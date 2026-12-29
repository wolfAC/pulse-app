"use client";

import { Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { useAIFocus, useAINarratives } from "@/features/ai/hooks/queries";
import { useDashboardSummaries } from "@/features/ai/hooks/use-dashboard-summaries";
import { usePremium } from "@/features/premium/hooks/usePremium";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useAreaOn } from "@/features/navigation/hooks/use-area-on";
import { PREMIUM_FEATURES } from "@/lib/premium";

import { INSIGHT_MODULES, collectCandidates, pickFocus } from "../utils/focus";
import { InsightsCard } from "./InsightsCard";
import { InsightsFocus } from "./insights-focus";

/** The few insights to look at first, high up on the home page. */
export function InsightsNote() {
  const currentEmail = useCurrentEmail();
  const { hasFeature } = usePremium();
  const { result } = useAnalytics(currentEmail);
  const { focus: storedFocus } = useAIFocus(currentEmail);
  const isOn = useAreaOn();
  const candidates = collectCandidates(result).filter((c) => isOn(c.module));
  // One insight has nothing to be put ahead of; from two on, the strip helps.
  const focus = pickFocus(candidates, storedFocus);
  if (!hasFeature(PREMIUM_FEATURES.ADVANCED_ANALYTICS) || candidates.length < 2) return null;
  return <InsightsFocus focus={focus} />;
}

export function InsightsDashboardSection() {
  const currentEmail = useCurrentEmail();
  const { result, isLoading } = useAnalytics(currentEmail);
  const { narratives } = useAINarratives(currentEmail);
  const isOn = useAreaOn();
  const summaries = useDashboardSummaries({ email: currentEmail ?? undefined, analytics: result });

  return (
    <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
      <section className="pt-6.5" data-cy="insights-section">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[1.4375rem] leading-tight font-bold tracking-[-0.035em]">Insights</h2>
          {isOn("finance") && <AskAiLink domain="finance" question="What stands out in my finances this month?" label="Assistant" className="mr-auto" />}
          {(summaries.available || summaries.running) && (
            <Button
              variant="outline"
              size="sm"
                            data-cy="insights-write"
              disabled={summaries.running}
              onClick={summaries.start}
            >
              {summaries.running ? <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="mr-1.5 size-4" aria-hidden="true" />}
              {summaries.running ? (summaries.phase === "loading" ? "Loading the model…" : "Writing on this device…") : "Write AI summaries"}
            </Button>
          )}
        </div>
        {summaries.failed && (
          <p role="alert" className="pt-2 text-[0.9375rem] text-destructive" data-cy="insights-write-error">
            The model could not start, so the summaries were not written. Your insights below are unchanged.
          </p>
        )}
        <div className="lg:columns-2 lg:gap-11 lg:*:break-inside-avoid">
          {INSIGHT_MODULES.filter(isOn).map((module) => (
            <InsightsCard
              key={module}
              module={module}
              narrative={narratives[module]?.content}
              narrativeAt={narratives[module]?.createdAt}
              insights={result?.[module]?.insights ?? []}
              isLoading={isLoading}
            />
          ))}
        </div>
      </section>
    </FeatureGate>
  );
}
