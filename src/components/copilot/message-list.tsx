"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/auth-context";
import {
  User,
  Bot,
  CheckCircle2,
  AlertCircle,
  Clock,
  Database,
  TrendingUp,
  TrendingDown,
  Lightbulb,
  ArrowRight,
  Copy,
  Check,
} from "lucide-react";
import { useState } from "react";
import type { MessageMetadata, EvidenceItem, MetricResult, ProcessingStep } from "@/types/copilot";
import type { Message } from "@/services/conversations";

// ── User Message ──

function UserMessage({ message }: { message: Message }) {
  const { profile, email } = useAuth();
  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : email?.[0]?.toUpperCase() || "?";

  return (
    <div className="flex gap-3 animate-slide-up">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
        {initials}
      </div>
      <div className="flex-1 min-w-0">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
            You
          </span>
          <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
            {formatTimestamp(message.created_at)}
          </span>
        </div>
        <div className="rounded-2xl rounded-tl-md bg-brand-600 px-4 py-3 text-sm text-white">
          {message.content}
        </div>
      </div>
    </div>
  );
}

// ── Assistant Message ──

function AssistantMessage({ message }: { message: Message }) {
  const [copied, setCopied] = useState(false);
  const metadata = message.metadata as MessageMetadata | null;

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex gap-3 animate-slide-up">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 dark:bg-neutral-800">
        <Bot className="h-4 w-4 text-brand-600 dark:text-brand-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
            Quantara
          </span>
          <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
            {formatTimestamp(message.created_at)}
          </span>
          {metadata?.confidence && (
            <ConfidenceBadge level={metadata.confidence} />
          )}
        </div>

        {/* Processing steps */}
        {metadata?.processingSteps && (
          <ProcessingSteps steps={metadata.processingSteps} />
        )}

        {/* Evidence */}
        {metadata?.evidence && metadata.evidence.length > 0 && (
          <EvidenceSection evidence={metadata.evidence} />
        )}

        {/* Metrics */}
        {metadata?.metrics && metadata.metrics.length > 0 && (
          <MetricsSection metrics={metadata.metrics} />
        )}

        {/* Main content */}
        <div className="rounded-2xl rounded-tl-md border border-neutral-150 bg-white px-5 py-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="prose prose-sm max-w-none text-neutral-800 dark:text-neutral-200">
            {renderContent(message.content)}
          </div>

          {/* Copy button */}
          <div className="mt-3 flex items-center gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-neutral-400 transition-colors hover:bg-neutral-50 hover:text-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-300"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Processing Steps ──

function ProcessingSteps({ steps }: { steps: ProcessingStep[] }) {
  return (
    <div className="mb-3 rounded-xl border border-neutral-100 bg-neutral-50/50 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-800/30">
      <p className="mb-2 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
        Analysis activity
      </p>
      <div className="space-y-1.5">
        {steps.map((step) => (
          <div key={step.id} className="flex items-center gap-2">
            {step.status === "completed" ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-success-500" />
            ) : step.status === "active" ? (
              <span className="relative flex h-3.5 w-3.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
                <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-brand-500" />
              </span>
            ) : step.status === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 text-danger-500" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-neutral-300 dark:text-neutral-600" />
            )}
            <span
              className={cn(
                "text-xs",
                step.status === "completed" && "text-neutral-600 dark:text-neutral-400",
                step.status === "active" && "font-medium text-neutral-900 dark:text-neutral-100",
                step.status === "error" && "text-danger-600 dark:text-danger-400",
                step.status === "pending" && "text-neutral-400 dark:text-neutral-500"
              )}
            >
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Evidence Section ──

function EvidenceSection({ evidence }: { evidence: EvidenceItem[] }) {
  return (
    <div className="mb-3 space-y-1.5">
      {evidence.map((item, i) => (
        <div
          key={i}
          className="flex items-center gap-2 rounded-lg border border-neutral-100 bg-neutral-50/50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-800/30"
        >
          <Database className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
          <div className="flex-1 min-w-0">
            <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
              {item.datasetName || item.sourceType}
            </span>
            {item.description && (
              <span className="ml-2 text-[11px] text-neutral-400 dark:text-neutral-500">
                {item.description}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Metrics Section ──

function MetricsSection({ metrics }: { metrics: MetricResult[] }) {
  return (
    <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {metrics.map((metric, i) => (
        <div
          key={i}
          className="rounded-lg border border-neutral-100 bg-neutral-50/50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-800/30"
        >
          <p className="text-[10px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            {metric.name}
          </p>
          <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {metric.formattedValue || String(metric.value)}
          </p>
          {metric.change !== undefined && (
            <div className="flex items-center gap-1 mt-0.5">
              {metric.changeDirection === "up" ? (
                <TrendingUp className="h-3 w-3 text-success-500" />
              ) : metric.changeDirection === "down" ? (
                <TrendingDown className="h-3 w-3 text-danger-500" />
              ) : null}
              <span
                className={cn(
                  "text-[10px] font-medium",
                  metric.changeDirection === "up" && "text-success-600 dark:text-success-400",
                  metric.changeDirection === "down" && "text-danger-600 dark:text-danger-400",
                  metric.changeDirection === "neutral" && "text-neutral-500"
                )}
              >
                {metric.change > 0 ? "+" : ""}{metric.change}%
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Confidence Badge ──

function ConfidenceBadge({ level }: { level: string }) {
  const variant =
    level === "high" ? "success" :
    level === "medium" ? "warning" :
    level === "low" ? "danger" : "neutral";

  return (
    <Badge variant={variant} size="sm">
      {level} confidence
    </Badge>
  );
}

// ── Content Renderer ──

function renderContent(content: string) {
  // Simple markdown-like rendering
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let currentList: string[] = [];
  let listType: "ul" | "ol" | null = null;

  const flushList = () => {
    if (currentList.length > 0 && listType) {
      const Tag = listType;
      elements.push(
        <Tag key={`list-${elements.length}`} className={cn(
          "my-2 space-y-1 pl-4",
          listType === "ol" ? "list-decimal" : "list-disc"
        )}>
          {currentList.map((item, i) => (
            <li key={i} className="text-sm text-neutral-700 dark:text-neutral-300">
              {item}
            </li>
          ))}
        </Tag>
      );
      currentList = [];
      listType = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Empty line
    if (line.trim() === "") {
      flushList();
      continue;
    }

    // Heading
    if (line.startsWith("## ")) {
      flushList();
      elements.push(
        <h2 key={i} className="mb-2 mt-4 text-base font-semibold text-neutral-900 dark:text-neutral-100">
          {line.slice(3)}
        </h2>
      );
      continue;
    }
    if (line.startsWith("### ")) {
      flushList();
      elements.push(
        <h3 key={i} className="mb-1.5 mt-3 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          {line.slice(4)}
        </h3>
      );
      continue;
    }

    // Unordered list
    if (line.match(/^[-*]\s/)) {
      if (listType !== "ul") {
        flushList();
        listType = "ul";
      }
      currentList.push(line.replace(/^[-*]\s/, ""));
      continue;
    }

    // Ordered list
    if (line.match(/^\d+\.\s/)) {
      if (listType !== "ol") {
        flushList();
        listType = "ol";
      }
      currentList.push(line.replace(/^\d+\.\s/, ""));
      continue;
    }

    // Bold line (KEY FINDING, IMPACT, etc.)
    if (line.startsWith("**") && line.endsWith("**")) {
      flushList();
      elements.push(
        <p key={i} className="mb-1 mt-3 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {line.slice(2, -2)}
        </p>
      );
      continue;
    }

    // Regular paragraph
    flushList();
    elements.push(
      <p key={i} className="my-1 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
        {renderInlineFormatting(line)}
      </p>
    );
  }

  flushList();
  return elements;
}

function renderInlineFormatting(text: string) {
  // Handle bold
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-neutral-900 dark:text-neutral-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    // Handle code
    const codeParts = part.split(/(`[^`]+`)/g);
    return codeParts.map((cp, j) => {
      if (cp.startsWith("`") && cp.endsWith("`")) {
        return (
          <code key={`${i}-${j}`} className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs font-mono dark:bg-neutral-800">
            {cp.slice(1, -1)}
          </code>
        );
      }
      return cp;
    });
  });
}

// ── Timestamp Formatting ──

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// ── Message List ──

interface MessageListProps {
  messages: Message[];
  loading?: boolean;
}

export function MessageList({ messages, loading }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        {messages.map((message) =>
          message.role === "user" ? (
            <UserMessage key={message.id} message={message} />
          ) : (
            <AssistantMessage key={message.id} message={message} />
          )
        )}

        {loading && (
          <div className="flex gap-3 animate-pulse-soft">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 dark:bg-neutral-800">
              <Bot className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            </div>
            <div className="flex-1">
              <div className="rounded-2xl rounded-tl-md border border-neutral-150 bg-white px-5 py-4 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-brand-400 animate-pulse" />
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    Analyzing your question...
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}

// ── Export individual message components for reuse ──
export { UserMessage, AssistantMessage };
