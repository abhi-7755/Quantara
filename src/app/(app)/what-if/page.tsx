"use client";

import { ComingNext } from "@/components/ui/coming-next";
import { FlaskConical } from "lucide-react";

export default function WhatIfPage() {
  return (
    <ComingNext
      title="What-If Lab"
      description="Interactive scenario simulation — test pricing changes, market shifts, and strategic decisions."
      icon={<FlaskConical className="h-7 w-7" />}
    />
  );
}
