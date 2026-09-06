/**
 * Dashboard Investigations API
 *
 * Returns recent investigation history from Copilot conversations.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface MessageRow {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  created_at: string;
}

interface AgentRunRow {
  status: string;
  output: Record<string, unknown> | null;
  completed_at: string | null;
}

interface Investigation {
  id: string;
  question: string;
  timestamp: string;
  dateLabel: string;
  status: "completed" | "in-progress" | "scheduled";
  insightPreview: string;
  href: string;
}

function formatDateLabel(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');

  if (isToday) {
    return `Today, ${hours}:${minutes}`;
  } else if (isYesterday) {
    return `Yesterday, ${hours}:${minutes}`;
  } else {
    const month = date.toLocaleString('en-US', { month: 'short' });
    const day = date.getDate();
    return `${month} ${day}, ${hours}:${minutes}`;
  }
}

function getStatusFromAgentRuns(agentRuns: AgentRunRow[]): "completed" | "in-progress" | "scheduled" {
  if (!agentRuns || agentRuns.length === 0) return "scheduled";

  const hasRunning = agentRuns.some(run => run.status === "running" || run.status === "pending");
  if (hasRunning) return "in-progress";

  const hasCompleted = agentRuns.some(run => run.status === "completed");
  if (hasCompleted) return "completed";

  const hasFailed = agentRuns.some(run => run.status === "failed");
  if (hasFailed) return "completed";

  return "scheduled";
}

function extractInsightPreview(messages: MessageRow[], agentRuns: AgentRunRow[]): string {
  // Try to get the latest assistant message
  const assistantMessages = messages.filter(m => m.role === "assistant");
  if (assistantMessages.length > 0) {
    const latest = assistantMessages[assistantMessages.length - 1];
    const content = latest.content.trim();
    if (content.length > 0) {
      return content.length > 120 ? content.slice(0, 117) + "..." : content;
    }
  }

  // Fallback to agent run output
  const completedRuns = agentRuns.filter(r => r.status === "completed" && r.output);
  if (completedRuns.length > 0) {
    const latest = completedRuns[0];
    const outputStr = JSON.stringify(latest.output);
    if (outputStr.length > 0) {
      return outputStr.length > 120 ? outputStr.slice(0, 117) + "..." : outputStr;
    }
  }

  return "No insights yet";
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json({ error: "Company ID required." }, { status: 400 });
    }

    // Verify membership
    const { data: membership } = await supabase
      .from("company_members")
      .select("id")
      .eq("company_id", companyId)
      .eq("user_id", user.id)
      .single();

    if (!membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    // Fetch recent conversations for the company
    const { data: conversations, error: convError } = await supabase
      .from("conversations")
      .select("id, title, updated_at, created_at")
      .eq("company_id", companyId)
      .order("updated_at", { ascending: false })
      .limit(4);

    if (convError || !conversations || conversations.length === 0) {
      return NextResponse.json({ investigations: [], available: false });
    }

    // For each conversation, fetch the first user message and latest agent runs
    const investigations: Investigation[] = [];

    for (const conv of conversations) {
      // Get first user message as the question
      const { data: userMessages } = await supabase
        .from("messages")
        .select("content, created_at")
        .eq("conversation_id", conv.id)
        .eq("role", "user")
        .order("created_at", { ascending: true })
        .limit(1);

      const question = userMessages && userMessages.length > 0
        ? userMessages[0].content
        : conv.title || "Untitled investigation";

      // Get all messages for insight preview
      const { data: allMessages } = await supabase
        .from("messages")
        .select("role, content, created_at")
        .eq("conversation_id", conv.id)
        .order("created_at", { ascending: true });

      // Get agent runs for status
      const { data: agentRuns } = await supabase
        .from("agent_runs")
        .select("status, output, completed_at")
        .eq("conversation_id", conv.id)
        .order("started_at", { ascending: false });

      const status = getStatusFromAgentRuns(agentRuns || []);
      const insightPreview = extractInsightPreview(allMessages || [], agentRuns || []);

      investigations.push({
        id: conv.id,
        question,
        timestamp: conv.updated_at,
        dateLabel: formatDateLabel(conv.updated_at),
        status,
        insightPreview,
        href: `/copilot/${conv.id}`,
      });
    }

    return NextResponse.json({ investigations, available: investigations.length > 0 });
  } catch (err) {
    console.error("[Dashboard Investigations] Unexpected error:", err);
    return NextResponse.json({ investigations: [], available: false });
  }
}
