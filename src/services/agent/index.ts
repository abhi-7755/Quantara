/**
 * Quantara Agent Service
 *
 * Manages agent run lifecycle:
 * - Create runs
 * - Update status
 * - Track execution metadata
 */

import { createClient } from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentRunStatus, AgentType } from "@/types/database";

// When called from the server (e.g. API routes), pass the server Supabase
// client explicitly — the browser client has no session there and RLS
// would reject every query. Client components can omit it.
type DbClient = SupabaseClient | undefined;

export interface AgentRun {
  id: string;
  company_id: string;
  user_id: string;
  conversation_id: string | null;
  agent_type: AgentType;
  status: AgentRunStatus;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  started_at: string;
  completed_at: string | null;
  metadata: Record<string, unknown> | null;
  error: string | null;
}

// ── Create Agent Run ──

export async function createAgentRun(
  params: {
    companyId: string;
    userId: string;
    conversationId: string;
    agentType: AgentType;
    input: Record<string, unknown>;
  },
  supabaseOverride?: DbClient
): Promise<AgentRun | null> {
  const supabase = supabaseOverride ?? createClient();

  const { data, error } = await supabase
    .from("agent_runs")
    .insert({
      company_id: params.companyId,
      user_id: params.userId,
      conversation_id: params.conversationId,
      agent_type: params.agentType,
      status: "pending" as AgentRunStatus,
      input: params.input,
      started_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    console.error("[Agent] Failed to create run:", error.message);
    return null;
  }

  return data;
}

// ── Update Agent Run Status ──

export async function updateAgentRunStatus(
  runId: string,
  status: AgentRunStatus,
  updates?: {
    output?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    error?: string;
  },
  supabaseOverride?: DbClient
): Promise<boolean> {
  const supabase = supabaseOverride ?? createClient();

  const updateData: Record<string, unknown> = { status };

  if (status === "completed" || status === "failed") {
    updateData.completed_at = new Date().toISOString();
  }
  if (updates?.output) updateData.output = updates.output;
  if (updates?.metadata) updateData.metadata = updates.metadata;
  if (updates?.error) updateData.error = updates.error;

  const { error } = await supabase
    .from("agent_runs")
    .update(updateData)
    .eq("id", runId);

  if (error) {
    console.error("[Agent] Failed to update run:", error.message);
    return false;
  }

  return true;
}

// ── Get Agent Run ──

export async function getAgentRun(
  runId: string,
  supabaseOverride?: DbClient
): Promise<AgentRun | null> {
  const supabase = supabaseOverride ?? createClient();

  const { data, error } = await supabase
    .from("agent_runs")
    .select("*")
    .eq("id", runId)
    .single();

  if (error) {
    console.error("[Agent] Failed to get run:", error.message);
    return null;
  }

  return data;
}

// ── List Agent Runs for Conversation ──

export async function getConversationAgentRuns(
  conversationId: string,
  supabaseOverride?: DbClient
): Promise<AgentRun[]> {
  const supabase = supabaseOverride ?? createClient();

  const { data, error } = await supabase
    .from("agent_runs")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("started_at", { ascending: false });

  if (error) {
    console.error("[Agent] Failed to list runs:", error.message);
    return [];
  }

  return data || [];
}
