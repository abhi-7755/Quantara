"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import {
  getMessages,
  getConversation,
  type Message,
  type Conversation,
} from "@/services/conversations";
import { MessageList } from "@/components/copilot/message-list";
import { MessageComposer } from "@/components/copilot/message-composer";
import { InvestigationErrorState } from "@/components/copilot/empty-states";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function ConversationPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userId, currentCompany } = useAuth();

  const conversationId = params.conversationId as string;
  const initialQuestion = searchParams.get("q");

  const [messages, setMessages] = useState<Message[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);

  // Load conversation and messages
  const loadConversation = useCallback(async () => {
    if (!currentCompany || !conversationId) return;

    setLoading(true);
    setError(null);

    // Verify conversation belongs to this company
    const conv = await getConversation(conversationId, currentCompany.id);
    if (!conv) {
      setUnauthorized(true);
      setLoading(false);
      return;
    }

    setConversation(conv);

    // Load messages
    const msgs = await getMessages(conversationId);
    setMessages(msgs);
    setLoading(false);
  }, [currentCompany, conversationId]);

  useEffect(() => {
    loadConversation();
  }, [loadConversation]);

  // Send message
  const handleSend = useCallback(
    async (message: string) => {
      if (!currentCompany || !userId || !conversationId || sending) return;

      setSending(true);
      setError(null);

      // Optimistically add user message
      const tempUserMsg: Message = {
        id: `temp-${Date.now()}`,
        conversation_id: conversationId,
        role: "user",
        content: message,
        metadata: null,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, tempUserMsg]);

      try {
        const res = await fetch("/api/copilot/message", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId, message }),
        });

        const result = await res.json();

        if (res.ok && result.success && result.userMessage && result.assistantMessage) {
          // Replace temp message with real ones
          setMessages((prev) => {
            const withoutTemp = prev.filter((m) => m.id !== tempUserMsg.id);
            return [...withoutTemp, result.userMessage!, result.assistantMessage!];
          });

          // Update conversation
          if (result.conversation) {
            setConversation(result.conversation);
          }
        } else {
          // Remove temp message and show error
          setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
          setError(result.error || "Failed to send message.");
        }
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
        setError("An unexpected error occurred.");
      } finally {
        setSending(false);
      }
    },
    [currentCompany, userId, conversationId, sending]
  );

  // Handle initial question from URL (must be declared after handleSend)
  useEffect(() => {
    if (initialQuestion && !loading && messages.length === 0 && !sending && currentCompany && userId) {
      handleSend(initialQuestion);
      // Remove the query param
      router.replace(`/copilot/${conversationId}`, { scroll: false });
    }
  }, [initialQuestion, loading, messages.length, sending, currentCompany, userId, handleSend, router, conversationId]);

  // Unauthorized state
  if (unauthorized) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-4 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-50 dark:bg-danger-500/15">
          <ShieldAlert className="h-7 w-7 text-danger-500" />
        </div>
        <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          Access denied
        </h2>
        <p className="mt-2 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
          You don&apos;t have access to this investigation. It may belong to a different workspace.
        </p>
        <Link href="/copilot" className="mt-5">
          <Button variant="outline" size="sm" icon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Copilot
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Error banner */}
      {error && (
        <div className="border-b border-danger-100 bg-danger-50 px-4 py-2.5 dark:border-danger-900/50 dark:bg-danger-950/30">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-danger-700 dark:text-danger-400">
              {error}
            </p>
            <button
              onClick={() => setError(null)}
              className="text-danger-500 hover:text-danger-700 dark:hover:text-danger-300"
            >
              <span className="sr-only">Dismiss</span>
              ×
            </button>
          </div>
        </div>
      )}

      {/* Messages */}
      <MessageList messages={messages} loading={sending} />

      {/* Error state when no messages */}
      {!loading && messages.length === 0 && !sending && (
        <InvestigationErrorState
          onRetry={() => loadConversation()}
          onNewInvestigation={() => router.push("/copilot")}
        />
      )}

      {/* Composer */}
      <MessageComposer
        onSend={handleSend}
        disabled={!currentCompany || !userId}
        loading={sending}
        placeholder="Ask a follow-up question..."
      />
    </div>
  );
}
