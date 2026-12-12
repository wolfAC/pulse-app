"use client";

import React from "react";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { InsightsCard } from "./InsightsCard";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAINarratives } from "@/features/ai/hooks/queries";

export function InsightsDashboardSection() {
  const currentEmail = useCurrentEmail();
  const { result, isLoading } = useAnalytics(currentEmail);
  const { narratives } = useAINarratives(currentEmail);

  return (
    <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
      <section className="mt-8 space-y-4" data-cy="insights-section">
        <h2 className="text-[0.9375rem] font-semibold tracking-tight">Insights</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InsightsCard
            module="finance"
            narrative={narratives.finance?.content}
            insights={result?.finance?.insights ?? []}
            isLoading={isLoading}
          />
          <InsightsCard
            module="health"
            narrative={narratives.health?.content}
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
            narrative={narratives.performance?.content}
            insights={result?.performance?.insights ?? []}
            isLoading={isLoading}
          />
        </div >
      </section>
    </FeatureGate>
  );
}
