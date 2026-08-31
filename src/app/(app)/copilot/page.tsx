"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { createConversation } from "@/services/conversations";
import { SuggestedQuestions } from "@/components/copilot/suggested-questions";
import { MessageComposer } from "@/components/copilot/message-composer";
import { Loader2 } from "lucide-react";

export default function CopilotPage() {
  const router = useRouter();
  const { userId, currentCompany } = useAuth();
  const [creating, setCreating] = useState(false);

  const handleSend = useCallback(
    async (message: string) => {
      if (!currentCompany || !userId || creating) return;

      setCreating(true);
      try {
        const conv = await createConversation(currentCompany.id, userId);
        if (conv) {
          // Navigate to the new conversation with the initial message
          router.push(`/copilot/${conv.id}?q=${encodeURIComponent(message)}`);
        }
      } catch (err) {
        console.error("Failed to create conversation:", err);
      } finally {
        setCreating(false);
      }
    },
    [currentCompany, userId, creating, router]
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Suggested questions (empty state) */}
      <SuggestedQuestions onSelect={handleSend} />

      {/* Composer at bottom */}
      <MessageComposer
        onSend={handleSend}
        disabled={!currentCompany || !userId}
        loading={creating}
        placeholder="Ask Quantara anything about your business..."
      />
    </div>
  );
}
