"use client";

import { ComingNext } from "@/components/ui/coming-next";
import { Lightbulb } from "lucide-react";

export default function InsightsPage() {
  return (
    <ComingNext
      title="Insights"
      description="AI-generated insights with root cause analysis, anomaly detection, and actionable recommendations."
      icon={<Lightbulb className="h-7 w-7" />}
    />
  );
}
