"use client";

import { ComingNext } from "@/components/ui/coming-next";
import { Settings } from "lucide-react";

export default function SettingsPage() {
  return (
    <ComingNext
      title="Settings"
      description="Configure your workspace, integrations, notifications, billing, and account preferences."
      icon={<Settings className="h-7 w-7" />}
    />
  );
}
