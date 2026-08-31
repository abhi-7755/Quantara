"use client";

import { ComingNext } from "@/components/ui/coming-next";
import { Bell } from "lucide-react";

export default function AlertsPage() {
  return (
    <ComingNext
      title="Alerts"
      description="Intelligent alerts with severity scoring, contextual impact analysis, and automated monitoring."
      icon={<Bell className="h-7 w-7" />}
    />
  );
}
