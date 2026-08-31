"use client";

import { cn } from "@/lib/utils";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "rounded-lg bg-neutral-200 dark:bg-neutral-800",
        "relative overflow-hidden",
        className
      )}
      aria-hidden="true"
    >
      <div className="absolute inset-0 skeleton-shimmer" />
    </div>
  );
}

export function KPISkeleton() {
  return (
    <div className="space-y-3 p-5">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-8 w-28" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-4 w-24" />
      </div>
      <Skeleton className="h-8 w-full" />
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="space-y-4 p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-16" />
      </div>
      <Skeleton className="h-48 w-full" />
    </div>
  );
}
