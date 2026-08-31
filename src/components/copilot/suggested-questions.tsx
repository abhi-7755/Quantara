"use client";

import { cn } from "@/lib/utils";
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Users,
  BarChart3,
  Sparkles,
} from "lucide-react";

interface SuggestedQuestion {
  category: string;
  icon: React.ReactNode;
  question: string;
}

const suggestions: SuggestedQuestion[] = [
  {
    category: "Performance",
    icon: <BarChart3 className="h-4 w-4" />,
    question: "Why did revenue change this month?",
  },
  {
    category: "Growth",
    icon: <TrendingUp className="h-4 w-4" />,
    question: "Which products are growing fastest?",
  },
  {
    category: "Risk",
    icon: <AlertTriangle className="h-4 w-4" />,
    question: "What business anomalies should I investigate?",
  },
  {
    category: "Customers",
    icon: <Users className="h-4 w-4" />,
    question: "Which customer segment has the highest churn?",
  },
  {
    category: "Forecast",
    icon: <TrendingDown className="h-4 w-4" />,
    question: "What is next month's expected revenue?",
  },
];

interface SuggestedQuestionsProps {
  onSelect: (question: string) => void;
}

export function SuggestedQuestions({ onSelect }: SuggestedQuestionsProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="mx-auto max-w-2xl text-center">
        {/* Brand mark */}
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg">
          <Sparkles className="h-8 w-8 text-white" />
        </div>

        <h2 className="mb-2 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          Quantara Intelligence
        </h2>
        <p className="mb-8 text-sm text-neutral-500 dark:text-neutral-400">
          Ask a question about your business.
        </p>

        {/* Suggestion cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {suggestions.map((suggestion, i) => (
            <button
              key={i}
              onClick={() => onSelect(suggestion.question)}
              className={cn(
                "group flex items-center gap-4 rounded-xl border border-neutral-150 bg-white p-4 text-left",
                "transition-all duration-200 hover:border-brand-200 hover:shadow-sm",
                "dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-brand-700",
                "animate-slide-up"
              )}
              style={{ animationDelay: `${i * 60}ms`, animationFillMode: "backwards" }}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition-colors group-hover:bg-brand-50 group-hover:text-brand-600 dark:bg-neutral-800 dark:text-neutral-400 dark:group-hover:bg-brand-950/50 dark:group-hover:text-brand-400">
                {suggestion.icon}
              </div>
              <div className="flex-1 min-w-0">
                <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  {suggestion.category}
                </span>
                <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  &ldquo;{suggestion.question}&rdquo;
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
