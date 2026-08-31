"use client";

import { useState } from "react";
import { ConversationSidebar } from "@/components/copilot/conversation-sidebar";
import { ContextPanel } from "@/components/copilot/context-panel";
import {
  PanelLeftOpen,
  PanelRightOpen,
} from "lucide-react";

export default function CopilotLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);

  return (
    <div className="flex h-full overflow-hidden">
      {/* Sidebar toggle (mobile) */}
      <button
        onClick={() => setSidebarOpen(true)}
        className="fixed bottom-4 left-4 z-30 flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-lg border border-neutral-200 text-neutral-600 transition-colors hover:bg-neutral-50 lg:hidden dark:bg-neutral-900 dark:border-neutral-700 dark:text-neutral-400"
        aria-label="Open conversation history"
      >
        <PanelLeftOpen className="h-5 w-5" />
      </button>

      {/* Context panel toggle (mobile) */}
      <button
        onClick={() => setContextOpen(true)}
        className="fixed bottom-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-lg border border-neutral-200 text-neutral-600 transition-colors hover:bg-neutral-50 lg:hidden dark:bg-neutral-900 dark:border-neutral-700 dark:text-neutral-400"
        aria-label="Open context panel"
      >
        <PanelRightOpen className="h-5 w-5" />
      </button>

      {/* Conversation Sidebar */}
      <ConversationSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {children}
      </div>

      {/* Context Panel */}
      <ContextPanel
        isOpen={contextOpen}
        onClose={() => setContextOpen(false)}
      />
    </div>
  );
}
