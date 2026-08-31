"use client";

import { ComingNext } from "@/components/ui/coming-next";
import { Users } from "lucide-react";

export default function TeamPage() {
  return (
    <ComingNext
      title="Team"
      description="Manage team members, roles, permissions, and access controls for your workspace."
      icon={<Users className="h-7 w-7" />}
    />
  );
}
