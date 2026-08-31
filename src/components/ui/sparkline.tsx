"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface SparklineProps {
  data: number[];
  color?: string;
  className?: string;
  height?: number;
  width?: number;
  trend?: "up" | "down" | "neutral";
}

export function Sparkline({
  data,
  className,
  height = 32,
  width = 80,
  trend = "neutral",
}: SparklineProps) {
  const pathData = useMemo(() => {
    if (!data.length) return "";
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;
    const padding = 2;
    const w = width - padding * 2;
    const h = height - padding * 2;

    const points = data.map((val, i) => {
      const x = padding + (i / (data.length - 1)) * w;
      const y = padding + h - ((val - min) / range) * h;
      return `${x},${y}`;
    });

    return `M ${points.join(" L ")}`;
  }, [data, width, height]);

  const areaPath = useMemo(() => {
    if (!pathData) return "";
    return `${pathData} L ${width - 2},${height - 2} L 2,${height - 2} Z`;
  }, [pathData, width, height]);

  const strokeColor =
    trend === "up"
      ? "var(--color-success-500)"
      : trend === "down"
      ? "var(--color-danger-500)"
      : "var(--color-brand-500)";

  const fillColor =
    trend === "up"
      ? "var(--color-success-500)"
      : trend === "down"
      ? "var(--color-danger-500)"
      : "var(--color-brand-500)";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <path d={areaPath} fill={fillColor} fillOpacity="0.08" />
      <path
        d={pathData}
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
