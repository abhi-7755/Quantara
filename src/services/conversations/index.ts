/**
 * Quantara Conversations Service
 *
 * Handles conversation CRUD operations with Supabase.
 * All operations respect RLS and company isolation.
 */

import { createClient } from "@/lib/supabase/client";
import type { MessageMetadata } from "@/types/copilot";

// ── Conversation Types ──

export interface Conversation {
  id: string;
  company_id: string;
  user_id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  metadata: MessageMetadata | null;
  created_at: string;
}

// ── List Conversations ──

export async function listConversations(
  companyId: string,
  options?: { limit?: number; offset?: number }
): Promise<Conversation[]> {
  const supabase = createClient();
  const limit = options?.limit ?? 50;
  const offset = options?.offset ?? 0;

  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("company_id", companyId)
    .order("updated_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error("[Conversations] Failed to list:", error.message);
    return [];
  }

  return data || [];
}

// ── Get Conversation by ID ──

export async function getConversation(
  conversationId: string,
  companyId: string
): Promise<Conversation | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .eq("company_id", companyId)
    .single();

  if (error) {
    console.error("[Conversations] Failed to get:", error.message);
    return null;
  }

  return data;
}

// ── Create Conversation ──

export async function createConversation(
  companyId: string,
  userId: string,
  title?: string
): Promise<Conversation | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("conversations")
    .insert({
      company_id: companyId,
      user_id: userId,
      title: title || null,
    })
    .select()
    .single();

  if (error) {
    console.error("[Conversations] Failed to create:", error.message);
    return null;
  }

  return data;
}

// ── Update Conversation Title ──

export async function updateConversationTitle(
  conversationId: string,
  companyId: string,
  title: string
): Promise<boolean> {
  const supabase = createClient();

  const { error } = await supabase
    .from("conversations")
    .update({ title, updated_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("company_id", companyId);

  if (error) {
    console.error("[Conversations] Failed to update title:", error.message);
    return false;
  }

  return true;
}

// ── Delete Conversation ──

export async function deleteConversation(
  conversationId: string,
  companyId: string
): Promise<boolean> {
  const supabase = createClient();

  // First delete messages
  await supabase
    .from("messages")
    .delete()
    .eq("conversation_id", conversationId);

  // Then delete conversation
  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId)
    .eq("company_id", companyId);

  if (error) {
    console.error("[Conversations] Failed to delete:", error.message);
    return false;
  }

  return true;
}

// ── Messages ──

export async function getMessages(conversationId: string): Promise<Message[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[Messages] Failed to fetch:", error.message);
    return [];
  }

  return data || [];
}

export async function createMessage(
  conversationId: string,
  role: Message["role"],
  content: string,
  metadata?: MessageMetadata
): Promise<Message | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      role,
      content,
      metadata: metadata || null,
    })
    .select()
    .single();

  if (error) {
    console.error("[Messages] Failed to create:", error.message);
    return null;
  }

  // Update conversation timestamp
  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  return data;
}

// ── Search Conversations ──

export async function searchConversations(
  companyId: string,
  query: string
): Promise<Conversation[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("company_id", companyId)
    .ilike("title", `%${query}%`)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) {
    console.error("[Conversations] Failed to search:", error.message);
    return [];
  }

  return data || [];
}
