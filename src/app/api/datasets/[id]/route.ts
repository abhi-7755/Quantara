/**
 * Dataset by ID API
 *
 * GET: Returns dataset with columns
 * DELETE: Securely deletes dataset and storage
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
      .select("*")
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

    // Get columns
    const { data: columns } = await supabase
      .from("dataset_columns")
      .select("*")
      .eq("dataset_id", id)
      .order("column_name");

    return NextResponse.json({
      dataset: { ...dataset, columns: columns || [] },
    });
  } catch (err) {
    console.error("[Dataset] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}

export async function DELETE(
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
      .select("id, company_id, storage_path")
      .eq("id", id)
      .single();

    if (error || !dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    // Verify membership with delete permission (admin+)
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
    if ((ROLE_LEVELS[membership.role] || 0) < ROLE_LEVELS["admin"]) {
      return NextResponse.json({ error: "Only admins can delete datasets." }, { status: 403 });
    }

    // Delete storage file
    if (dataset.storage_path) {
      await supabase.storage.from("datasets").remove([dataset.storage_path]);
    }

    // Delete columns
    await supabase.from("dataset_columns").delete().eq("dataset_id", id);

    // Delete dataset
    await supabase.from("datasets").delete().eq("id", id);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Dataset Delete] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
