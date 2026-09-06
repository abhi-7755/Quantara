/**
 * Dataset Upload API
 *
 * Handles file upload to Supabase Storage and triggers ingestion.
 * Validates authentication, role, file type, and size.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";


// Max file size: 100MB
const MAX_FILE_SIZE = 100 * 1024 * 1024;
const ALLOWED_TYPES = {
  "text/csv": "csv",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/csv": "csv",
};
const ALLOWED_EXTENSIONS = [".csv", ".xlsx", ".xls"];

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    // 2. Parse form data
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const companyId = formData.get("companyId") as string | null;
    const name = formData.get("name") as string | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    if (!companyId) {
      return NextResponse.json({ error: "Company ID required." }, { status: 400 });
    }

    // 3. Validate company membership and role
    const { data: membership, error: memberError } = await supabase
      .from("company_members")
      .select("id, role")
      .eq("company_id", companyId)
      .eq("user_id", user.id)
      .single();

    if (memberError || !membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const ROLE_LEVELS: Record<string, number> = { owner: 5, admin: 4, manager: 3, analyst: 2, viewer: 1 };
    if ((ROLE_LEVELS[membership.role] || 0) < ROLE_LEVELS["manager"]) {
      return NextResponse.json({ error: "Your role does not have permission to upload datasets." }, { status: 403 });
    }

    // 4. Validate file
    const fileName = file.name;
    const fileExt = fileName.split(".").pop()?.toLowerCase() || "";
    const fileSize = file.size;

    if (!ALLOWED_EXTENSIONS.includes(`.${fileExt}`)) {
      return NextResponse.json({ error: "Unsupported file type. Please upload CSV, XLSX, or XLS." }, { status: 400 });
    }

    if (fileSize > MAX_FILE_SIZE) {
      return NextResponse.json({ error: `File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB.` }, { status: 400 });
    }

    if (fileSize === 0) {
      return NextResponse.json({ error: "File is empty." }, { status: 400 });
    }

    // 5. Generate dataset ID and storage path
    const datasetId = crypto.randomUUID();
    const storagePath = `company/${companyId}/datasets/${datasetId}/${fileName}`;
    const sourceType = fileExt === "csv" ? "csv" : "excel";

    // 6. Create dataset record
    const datasetName = name || fileName.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
    const { error: insertError } = await supabase
      .from("datasets")
      .insert({
        id: datasetId,
        company_id: companyId,
        name: datasetName,
        description: null,
        source_type: sourceType,
        storage_path: storagePath,
        status: "uploading",
        created_by: user.id,
      });

    if (insertError) {
      console.error("[Upload] Failed to create dataset record:", insertError.message);
      return NextResponse.json({ error: "Failed to create dataset record." }, { status: 500 });
    }

    // 7. Upload to Supabase Storage
    const arrayBuffer = await file.arrayBuffer();
    const fileBytes = new Uint8Array(arrayBuffer);

    const { error: uploadError } = await supabase.storage
      .from("datasets")
      .upload(storagePath, fileBytes, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      console.error("[Upload] Storage upload failed:", uploadError.message);
      // Mark dataset as failed
      await supabase
        .from("datasets")
        .update({ status: "error" })
        .eq("id", datasetId);
      return NextResponse.json({ error: "Failed to upload file to storage." }, { status: 500 });
    }

    // 8. Update status to uploaded
    await supabase
      .from("datasets")
      .update({ status: "processing" })
      .eq("id", datasetId);

    // 9. Trigger ingestion (call Python analytics service)
    const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
    if (analyticsUrl) {
      try {
        const ingestResponse = await fetch(`${analyticsUrl}/ingest`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
          },
          body: JSON.stringify({
            dataset_id: datasetId,
            company_id: companyId,
            storage_path: storagePath,
            file_type: fileExt,
            file_name: fileName,
          }),
        });

        const ingestResult = await ingestResponse.json();

        if (ingestResult.success) {
          // Update dataset with profiling results
          await supabase
            .from("datasets")
            .update({
              status: "ready",
              row_count: ingestResult.row_count,
              quality_score: ingestResult.quality_score,
              schema: { columns: ingestResult.columns },
              last_synced_at: new Date().toISOString(),
            })
            .eq("id", datasetId);

          // Insert column metadata
          if (ingestResult.columns && Array.isArray(ingestResult.columns)) {
            const columnInserts = ingestResult.columns.map((col: Record<string, unknown>) => ({
              dataset_id: datasetId,
              column_name: col.column_name,
              display_name: col.column_name,
              data_type: col.data_type,
              semantic_type: col.semantic_type || "unknown",
              nullable: (col.null_count as number) > 0,
              unique_values_count: col.unique_count,
              null_count: col.null_count,
              metadata: {
                business_role: col.business_role,
                null_percentage: col.null_percentage,
                unique_percentage: col.unique_percentage,
                sample_values: col.sample_values,
                statistics: col.statistics,
                possible_sensitive: col.possible_sensitive,
                semantic_confidence: col.semantic_confidence,
                business_role_confidence: col.business_role_confidence,
              },
            }));

            await supabase.from("dataset_columns").delete().eq("dataset_id", datasetId);
            await supabase.from("dataset_columns").insert(columnInserts);
          }
        } else {
          await supabase
            .from("datasets")
            .update({ status: "error" })
            .eq("id", datasetId);
        }
      } catch (err) {
        console.error("[Upload] Ingestion failed:", err);
        // Keep as processing - retry can be used later
      }
    } else {
      // No analytics service - mark as ready (basic upload only)
      await supabase
        .from("datasets")
        .update({ status: "ready" })
        .eq("id", datasetId);
    }

    return NextResponse.json({
      success: true,
      dataset: {
        id: datasetId,
        name: datasetName,
        source_type: sourceType,
        storage_path: storagePath,
        file_size: fileSize,
      },
    });
  } catch (err) {
    console.error("[Upload] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
