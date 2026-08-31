"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import {
  listConversations,
  createConversation,
  searchConversations,
  type Conversation,
} from "@/services/conversations";
import {
  Plus,
  Search,
  MessageSquare,
  X,
  Loader2,
  ChevronRight,
} from "lucide-react";

// ── Date Grouping ──

interface ConversationGroup {
  label: string;
  conversations: Conversation[];
}

function groupConversations(conversations: Conversation[]): ConversationGroup[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const groups: Record<string, Conversation[]> = {
    Today: [],
    Yesterday: [],
    "Previous 7 days": [],
    Older: [],
  };

  for (const conv of conversations) {
    const date = new Date(conv.updated_at);
    const convDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (convDate >= today) {
      groups["Today"].push(conv);
    } else if (convDate >= yesterday) {
      groups["Yesterday"].push(conv);
    } else if (convDate >= sevenDaysAgo) {
      groups["Previous 7 days"].push(conv);
    } else {
      groups["Older"].push(conv);
    }
  }

  return Object.entries(groups)
    .filter(([, convs]) => convs.length > 0)
    .map(([label, convs]) => ({ label, conversations: convs }));
}

// ── Time Formatting ──

function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// ── Sidebar Component ──

interface ConversationSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ConversationSidebar({ isOpen, onClose }: ConversationSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { userId, currentCompany } = useAuth();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Conversation[] | null>(null);
  const [creating, setCreating] = useState(false);

  // Load conversations
  const loadConversations = useCallback(async () => {
    if (!currentCompany) return;
    setLoading(true);
    const convs = await listConversations(currentCompany.id, { limit: 50 });
    setConversations(convs);
    setLoading(false);
  }, [currentCompany]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Search
  useEffect(() => {
    if (!searchQuery.trim() || !currentCompany) {
      setSearchResults(null);
      return;
    }

    const timeout = setTimeout(async () => {
      const results = await searchConversations(currentCompany.id, searchQuery);
      setSearchResults(results);
    }, 300);

    return () => clearTimeout(timeout);
  }, [searchQuery, currentCompany]);

  // Create new conversation
  const handleNewInvestigation = async () => {
    if (!currentCompany || !userId || creating) return;

    setCreating(true);
    const conv = await createConversation(currentCompany.id, userId);
    setCreating(false);

    if (conv) {
      setConversations((prev) => [conv, ...prev]);
      router.push(`/copilot/${conv.id}`);
      onClose();
    }
  };

  const displayConversations = searchResults ?? conversations;
  const groups = groupConversations(displayConversations);
  const activeId = pathname.split("/copilot/")[1];

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden animate-fade-in"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-neutral-150 bg-white",
          "dark:border-neutral-800 dark:bg-neutral-950",
          "transition-all duration-300 ease-in-out",
          "lg:relative lg:z-auto lg:w-[280px]",
          isOpen ? "w-[300px] translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-150 px-4 dark:border-neutral-800">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Investigations
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 lg:hidden dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New Investigation Button */}
        <div className="p-3">
          <button
            onClick={handleNewInvestigation}
            disabled={creating}
            className={cn(
              "flex w-full items-center gap-2 rounded-xl border border-dashed border-neutral-200 bg-white px-4 py-2.5",
              "text-sm font-medium text-neutral-700 transition-all duration-150",
              "hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700",
              "dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300",
              "dark:hover:border-brand-600 dark:hover:bg-brand-950/50 dark:hover:text-brand-400",
              creating && "pointer-events-none opacity-50"
            )}
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            New Investigation
          </button>
        </div>

        {/* Search */}
        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search investigations..."
              className={cn(
                "w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-xs",
                "text-neutral-900 placeholder:text-neutral-400",
                "focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-200",
                "dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100",
                "dark:placeholder:text-neutral-500 dark:focus:border-brand-600"
              )}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-neutral-400 hover:text-neutral-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-3">
          {loading ? (
            <div className="space-y-2 py-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
              ))}
            </div>
          ) : displayConversations.length === 0 ? (
            <div className="py-8 text-center">
              <MessageSquare className="mx-auto mb-3 h-8 w-8 text-neutral-300 dark:text-neutral-600" />
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {searchQuery ? "No matching investigations" : "Start your first business investigation"}
              </p>
            </div>
          ) : (
            <div className="py-2">
              {groups.map((group) => (
                <div key={group.label} className="mb-4">
                  <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.conversations.map((conv) => (
                      <Link
                        key={conv.id}
                        href={`/copilot/${conv.id}`}
                        onClick={onClose}
                        className={cn(
                          "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150",
                          activeId === conv.id
                            ? "bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-400"
                            : "text-neutral-700 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-800/50"
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                            activeId === conv.id
                              ? "bg-brand-100 dark:bg-brand-900/50"
                              : "bg-neutral-100 dark:bg-neutral-800"
                          )}
                        >
                          <MessageSquare
                            className={cn(
                              "h-3.5 w-3.5",
                              activeId === conv.id
                                ? "text-brand-600 dark:text-brand-400"
                                : "text-neutral-400 dark:text-neutral-500"
                            )}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">
                            {conv.title || "New Investigation"}
                          </p>
                          <p className="text-[10px] text-neutral-400 dark:text-neutral-500">
                            {formatTime(conv.updated_at)}
                          </p>
                        </div>
                        <ChevronRight
                          className={cn(
                            "h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity",
                            activeId === conv.id
                              ? "text-brand-400 opacity-100"
                              : "text-neutral-300 group-hover:opacity-100 dark:text-neutral-600"
                          )}
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
