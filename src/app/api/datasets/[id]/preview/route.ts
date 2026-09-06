/**
 * Dataset Preview API
 *
 * Returns a limited number of rows for preview.
 * Never loads the complete dataset into the browser.
 * Masks sensitive columns.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const PREVIEW_ROWS = 100;

export async function GET(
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
      .select("id, company_id, storage_path, status")
      .eq("id", id)
      .single();

    if (error || !dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    // Verify membership
    const { data: membership } = await supabase
      .from("company_members")
      .select("id")
      .eq("company_id", dataset.company_id)
      .eq("user_id", user.id)
      .single();

    if (!membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    if (!dataset.storage_path) {
      return NextResponse.json({ error: "No data file associated." }, { status: 404 });
    }

    // Get column info for PII masking
    const { data: columns } = await supabase
      .from("dataset_columns")
      .select("column_name, metadata")
      .eq("dataset_id", id);

    const sensitiveColumns = new Set<string>();
    columns?.forEach((col) => {
      const meta = col.metadata as Record<string, unknown> | null;
      if (meta?.possible_sensitive) {
        sensitiveColumns.add(col.column_name);
      }
    });

    // Download and parse file (first N rows only)
    const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
    if (analyticsUrl) {
      try {
        const response = await fetch(
          `${analyticsUrl}/preview?dataset_id=${id}&company_id=${dataset.company_id}&rows=${PREVIEW_ROWS}`,
          {
            headers: { "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}` },
          }
        );
        if (response.ok) {
          const data = await response.json();
          // Apply PII masking to sensitive columns (same as basic preview path)
          if (Array.isArray(data?.rows) && sensitiveColumns.size > 0) {
            data.rows = data.rows.map((row: Record<string, unknown>) => {
              const masked: Record<string, unknown> = { ...row };
              for (const colName of sensitiveColumns) {
                const val = masked[colName];
                if (typeof val === "string") {
                  masked[colName] = maskPII(val);
                }
              }
              return masked;
            });
          }
          return NextResponse.json(data);
        }
      } catch {
        // Fall through to basic preview
      }
    }

    // Basic preview - download file and take first rows
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("datasets")
      .download(dataset.storage_path);

    if (downloadError || !fileData) {
      return NextResponse.json({ error: "Failed to load preview." }, { status: 500 });
    }

    const text = await fileData.text();
    const lines = text.split("\n").filter((l) => l.trim());

    if (lines.length === 0) {
      return NextResponse.json({ rows: [], columns: [] });
    }

    // Parse CSV header
    const header = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    const rows: Record<string, unknown>[] = [];

    for (let i = 1; i < Math.min(lines.length, PREVIEW_ROWS + 1); i++) {
      const values = lines[i].split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, unknown> = {};
      header.forEach((h, idx) => {
        let val: string | number | null = values[idx] || null;

        // Try to parse numbers
        if (val && !isNaN(Number(val))) {
          val = Number(val);
        }

        // Mask sensitive columns
        if (sensitiveColumns.has(h) && typeof val === "string") {
          val = maskPII(val);
        }

        row[h] = val;
      });
      rows.push(row);
    }

    return NextResponse.json({
      rows,
      columns: header,
      total_rows: lines.length - 1,
      preview_rows: rows.length,
    });
  } catch (err) {
    console.error("[Preview] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}

function maskPII(value: string): string {
  if (!value || value.length < 3) return "***";
  if (value.includes("@")) {
    const [local, domain] = value.split("@");
    return `${local[0]}***@${domain}`;
  }
  return `${value[0]}***${value[value.length - 1]}`;
}
