"use client";

import { Note } from "@/components/ui/plate-parts";
import { cn } from "@/lib/utils";
import { PremiumFeature, FEATURE_MAP } from "@/lib/premium";
import { usePremium } from "../hooks/usePremium";

import { Crown, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOpenPremiumModal } from "../hooks/usePremiumModal";
/** One line on why each locked feature is worth having. */
const GATE_BLURB: Record<PremiumFeature, string> = {
  drive_sync: "Back up your data and keep every device in step.",
  ai_insights: "Plain-language insights from your own numbers.",
  pdf_import: "Bring in a bank statement and skip the typing.",
  advanced_analytics: "Trends, breakdowns and comparisons across your data.",
};

interface FeatureGateProps {
  feature: PremiumFeature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function FeatureGate({ feature, children, fallback }: FeatureGateProps) {
  const { hasFeature, isLoading } = usePremium();
  const triggerUpgrade = useOpenPremiumModal();

  if (isLoading) return <div className="h-full min-h-32 w-full animate-pulse bg-muted" />;

  if (!hasFeature(feature)) {
    return (
      fallback || (
        // `@container`: the gate adapts to the space it is given, a note in a screen or section,
        // just a small lock button on something tiny like an inline button.
        <div className="@container h-full">
          <button
            type="button"
            onClick={triggerUpgrade}
            className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 bg-tint px-3 text-sm font-semibold focus-visible:outline-2 @min-[12rem]:hidden"
          >
            <Lock className="size-3.5" aria-hidden="true" />
            Upgrade
          </button>
          <section aria-label={`Unlock ${FEATURE_MAP[feature]}`} data-cy="premium-gate" className="hidden pt-6 @min-[12rem]:block">
            <Note
              title={`Unlock ${FEATURE_MAP[feature]}`}
              action={
                <Button icon={<Crown />} data-cy="premium-gate-upgrade" onClick={triggerUpgrade}>
                  Upgrade to Premium
                </Button>
              }
            >
              {GATE_BLURB[feature]}
            </Note>
          </section>
        </div>
      )
    );
  }

  return <>{children}</>;
}

export function PremiumBadge({ className }: { className?: string }) {
  const { premiumStatus } = usePremium();
  if (!premiumStatus.isPremium) return null;

  return (
    <div
      className={cn(
        "px-2 py-0.5 bg-warning text-warning-foreground text-[11px] font-semibold",
        className,
      )}
    >
      Premium
    </div>
  );
}
