"use client";

import { ComingNext } from "@/components/ui/coming-next";
import { TrendingUp } from "lucide-react";

export default function ForecastsPage() {
  return (
    <ComingNext
      title="Forecasts"
      description="AI-powered forecasting with confidence intervals, scenario modeling, and trend decomposition."
      icon={<TrendingUp className="h-7 w-7" />}
    />
  );
}
