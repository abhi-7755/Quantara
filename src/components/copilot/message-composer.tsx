"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import {
  ArrowUp,
  Paperclip,
  Mic,
  Loader2,
  Sparkles,
} from "lucide-react";

interface MessageComposerProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  loading?: boolean;
  placeholder?: string;
}

export function MessageComposer({
  onSend,
  disabled = false,
  loading = false,
  placeholder = "Ask Quantara anything about your business...",
}: MessageComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  const adjustHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    const maxHeight = 160; // ~6 lines
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  // Handle send
  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled || loading) return;

    onSend(trimmed);
    setValue("");

    // Reset height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [value, disabled, loading, onSend]);

  // Handle keyboard
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = value.trim().length > 0 && !disabled && !loading;

  return (
    <div className="border-t border-neutral-150 bg-white px-4 py-4 dark:border-neutral-800 dark:bg-neutral-950 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <div
          className={cn(
            "relative flex items-end gap-2 rounded-2xl border bg-white p-2 transition-all duration-200",
            "dark:bg-neutral-900",
            loading
              ? "border-brand-200 ring-2 ring-brand-100 dark:border-brand-700 dark:ring-brand-900/50"
              : "border-neutral-200 focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-100 dark:border-neutral-700 dark:focus-within:border-brand-600 dark:focus-within:ring-brand-900/50"
          )}
        >
          {/* Loading indicator */}
          {loading && (
            <div className="absolute -top-8 left-0 flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs text-brand-700 dark:bg-brand-950/50 dark:text-brand-400 animate-slide-down">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Quantara is analyzing...</span>
            </div>
          )}

          {/* Attachment button placeholder */}
          <button
            disabled
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-neutral-300 transition-colors dark:text-neutral-600"
            title="Attachments coming soon"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            className={cn(
              "flex-1 resize-none bg-transparent px-1 py-2 text-sm text-neutral-900 placeholder:text-neutral-400",
              "focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500",
              "disabled:cursor-not-allowed disabled:opacity-50"
            )}
          />

          {/* Microphone placeholder */}
          <button
            disabled
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-neutral-300 transition-colors dark:text-neutral-600"
            title="Voice input coming soon"
          >
            <Mic className="h-4 w-4" />
          </button>

          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={!canSend}
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-150",
              canSend
                ? "bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 shadow-sm"
                : "bg-neutral-100 text-neutral-300 dark:bg-neutral-800 dark:text-neutral-600"
            )}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Helper text */}
        <div className="mt-2 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3 w-3 text-neutral-300 dark:text-neutral-600" />
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
              AI-powered business intelligence
            </span>
          </div>
          <div className="flex items-center gap-1">
            <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-500">
              Enter
            </kbd>
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500">to send</span>
            <span className="mx-1 text-neutral-300 dark:text-neutral-600">·</span>
            <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-500">
              Shift+Enter
            </kbd>
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500">newline</span>
          </div>
        </div>
      </div>
    </div>
  );
}
