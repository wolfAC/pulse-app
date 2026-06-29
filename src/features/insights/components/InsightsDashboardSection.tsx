"use client";

import React from "react";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { InsightsCard } from "./InsightsCard";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useAppContext } from "@/contexts/app-context";

export function InsightsDashboardSection() {
  const { currentEmail } = useAppContext();
  const { result, isLoading } = useAnalytics(currentEmail);

  return (
    <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
      <section className="mt-8 space-y-4" data-cy="insights-section">
        <h2 className="text-xl font-bold tracking-tight">Insights</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InsightsCard
            module="finance"
            insights={result?.finance?.insights ?? []}
            isLoading={isLoading}
          />
          <InsightsCard
            module="health"
            insights={result?.health?.insights ?? []}
            isLoading={isLoading}
          />
          <InsightsCard
            module="habits"
            insights={result?.habits?.insights ?? []}
            isLoading={isLoading}
          />
          <InsightsCard
            module="goals"
            insights={result?.goals?.insights ?? []}
            isLoading={isLoading}
          />
          <InsightsCard
            module="performance"
            insights={result?.performance?.insights ?? []}
            isLoading={isLoading}
          />
        </div >
      </section>
    </FeatureGate>
  );
}
