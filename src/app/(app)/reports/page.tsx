"use client";

import { ComingNext } from "@/components/ui/coming-next";
import { FileBarChart } from "lucide-react";

export default function ReportsPage() {
  return (
    <ComingNext
      title="Executive Reports"
      description="AI-generated executive reports with narrative summaries, key metrics, and visual intelligence."
      icon={<FileBarChart className="h-7 w-7" />}
    />
  );
}
