/**
 * Dataset Retry API
 *
 * Re-processes a failed dataset ingestion.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    // Get dataset
    const { data: dataset, error } = await supabase
      .from("datasets")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    // Verify membership
    const { data: membership } = await supabase
      .from("company_members")
      .select("id, role")
      .eq("company_id", dataset.company_id)
      .eq("user_id", user.id)
      .single();

    if (!membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const ROLE_LEVELS: Record<string, number> = { owner: 5, admin: 4, manager: 3, analyst: 2, viewer: 1 };
    if ((ROLE_LEVELS[membership.role] || 0) < ROLE_LEVELS["manager"]) {
      return NextResponse.json({ error: "Insufficient permissions." }, { status: 403 });
    }

    // Reset status and retry
    await supabase
      .from("datasets")
      .update({ status: "processing" })
      .eq("id", id);

    const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
    if (analyticsUrl && dataset.storage_path) {
      try {
        const fileExt = dataset.storage_path.split(".").pop() || "csv";
        const fileName = dataset.storage_path.split("/").pop() || "data.csv";

        const ingestResponse = await fetch(`${analyticsUrl}/ingest`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
          },
          body: JSON.stringify({
            dataset_id: id,
            company_id: dataset.company_id,
            storage_path: dataset.storage_path,
            file_type: fileExt,
            file_name: fileName,
          }),
        });

        const ingestResult = await ingestResponse.json();

        if (ingestResult.success) {
          await supabase
            .from("datasets")
            .update({
              status: "ready",
              row_count: ingestResult.row_count,
              quality_score: ingestResult.quality_score,
              schema: { columns: ingestResult.columns },
              last_synced_at: new Date().toISOString(),
            })
            .eq("id", id);

          // Update columns
          if (ingestResult.columns && Array.isArray(ingestResult.columns)) {
            await supabase.from("dataset_columns").delete().eq("dataset_id", id);
            const columnInserts = ingestResult.columns.map((col: Record<string, unknown>) => ({
              dataset_id: id,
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
                statistics: col.statistics,
              },
            }));
            await supabase.from("dataset_columns").insert(columnInserts);
          }

          return NextResponse.json({ success: true, status: "ready" });
        } else {
          await supabase
            .from("datasets")
            .update({ status: "error" })
            .eq("id", id);
          return NextResponse.json({ error: ingestResult.error || "Ingestion failed." }, { status: 500 });
        }
      } catch (err) {
        console.error("[Retry] Ingestion failed:", err);
        await supabase
          .from("datasets")
          .update({ status: "error" })
          .eq("id", id);
        return NextResponse.json({ error: "Ingestion service unavailable." }, { status: 500 });
      }
    } else {
      // No analytics service
      await supabase
        .from("datasets")
        .update({ status: "ready" })
        .eq("id", id);
      return NextResponse.json({ success: true, status: "ready" });
    }
  } catch (err) {
    console.error("[Retry] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
