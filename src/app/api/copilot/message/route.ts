/**
 * Copilot Message API
 *
 * Handles sending messages to the copilot.
 * Validates authentication and company membership.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendInvestigationMessage } from "@/services/copilot";

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    // 2. Parse body
    const body = await request.json();
    const { conversationId, message } = body;

    if (!conversationId || !message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json(
        { error: "conversationId and message are required." },
        { status: 400 }
      );
    }

    if (message.length > 10000) {
      return NextResponse.json(
        { error: "Message is too long (max 10,000 characters)." },
        { status: 400 }
      );
    }

    // 3. Validate conversation belongs to user's company
    const { data: conversation, error: convError } = await supabase
      .from("conversations")
      .select("id, company_id")
      .eq("id", conversationId)
      .single();

    if (convError || !conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    // 4. Verify user is a member of the conversation's company
    const { data: membership, error: memberError } = await supabase
      .from("company_members")
      .select("id, role")
      .eq("company_id", conversation.company_id)
      .eq("user_id", user.id)
      .single();

    if (memberError || !membership) {
      return NextResponse.json(
        { error: "You do not have access to this conversation." },
        { status: 403 }
      );
    }

    // 5. Check role permission for copilot
    const ROLE_LEVELS: Record<string, number> = {
      owner: 5,
      admin: 4,
      manager: 3,
      analyst: 2,
      viewer: 1,
    };

    if ((ROLE_LEVELS[membership.role] || 0) < ROLE_LEVELS["manager"]) {
      return NextResponse.json(
        { error: "Your role does not have access to the AI Copilot." },
        { status: 403 }
      );
    }

    // 6. Send investigation message
    // Pass the server Supabase client so the service's DB operations run
    // with the user's session (the browser client has no session on the server).
    const result = await sendInvestigationMessage({
      companyId: conversation.company_id,
      userId: user.id,
      conversationId,
      message: message.trim(),
      supabase,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to process message." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      userMessage: result.userMessage,
      assistantMessage: result.assistantMessage,
      conversation: result.conversation,
    });
  } catch (err) {
    console.error("[Copilot API] Unexpected error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
