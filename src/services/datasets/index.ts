/**
 * Quantara Datasets Service
 *
 * Handles dataset metadata operations:
 * - List company datasets
 * - Get dataset by ID
 * - Create dataset record
 * - Update dataset status
 * - Get dataset columns
 */

import { createClient } from "@/lib/supabase/client";
import type { Dataset, DatasetColumn, DatasetSourceType, DatasetStatus } from "@/types/database";

// ── List Company Datasets ──

export async function getCompanyDatasets(companyId: string): Promise<Dataset[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("datasets")
    .select("*")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[Datasets] Failed to fetch datasets:", error.message);
    return [];
  }

  return data || [];
}

// ── Get Dataset by ID ──

export async function getDatasetById(datasetId: string): Promise<Dataset | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("datasets")
    .select("*")
    .eq("id", datasetId)
    .single();

  if (error) {
    console.error("[Datasets] Failed to fetch dataset:", error.message);
    return null;
  }

  return data;
}

// ── Create Dataset ──

export interface CreateDatasetInput {
  companyId: string;
  name: string;
  description?: string;
  sourceType: DatasetSourceType;
  storagePath?: string;
  createdBy?: string;
}

export async function createDataset({
  companyId,
  name,
  description,
  sourceType,
  storagePath,
  createdBy,
}: CreateDatasetInput): Promise<Dataset | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("datasets")
    .insert({
      company_id: companyId,
      name,
      description: description || null,
      source_type: sourceType,
      storage_path: storagePath || null,
      status: "processing" as DatasetStatus,
      created_by: createdBy || null,
    })
    .select()
    .single();

  if (error) {
    console.error("[Datasets] Failed to create dataset:", error.message);
    return null;
  }

  return data;
}

// ── Update Dataset Status ──

export async function updateDatasetStatus(
  datasetId: string,
  status: DatasetStatus,
  updates?: { row_count?: number; quality_score?: number; schema?: Record<string, unknown> }
): Promise<boolean> {
  const supabase = createClient();

  const { error } = await supabase
    .from("datasets")
    .update({
      status,
      ...updates,
      last_synced_at: status === "ready" ? new Date().toISOString() : undefined,
    })
    .eq("id", datasetId);

  if (error) {
    console.error("[Datasets] Failed to update dataset status:", error.message);
    return false;
  }

  return true;
}

// ── Get Dataset Columns ──

export async function getDatasetColumns(datasetId: string): Promise<DatasetColumn[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("dataset_columns")
    .select("*")
    .eq("dataset_id", datasetId)
    .order("column_name");

  if (error) {
    console.error("[Datasets] Failed to fetch columns:", error.message);
    return [];
  }

  return data || [];
}

// ── Delete Dataset ──

export async function deleteDataset(datasetId: string): Promise<boolean> {
  const supabase = createClient();

  const { error } = await supabase
    .from("datasets")
    .delete()
    .eq("id", datasetId);

  if (error) {
    console.error("[Datasets] Failed to delete dataset:", error.message);
    return false;
  }

  return true;
}
