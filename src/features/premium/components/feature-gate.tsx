"use client";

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
  /**
   * "card" (default): a unlock card centred in the space, for a screen or tab.
   * "section": the card takes the full width of what it locks, so it lines up with the sections around it (Settings).
   */
  layout?: "card" | "section";
}

export function FeatureGate({ feature, children, fallback, layout = "card" }: FeatureGateProps) {
  const { hasFeature, isLoading } = usePremium();
  const triggerUpgrade = useOpenPremiumModal();

  if (isLoading)
    return (
      <div className="animate-pulse bg-muted h-full min-h-32 w-full rounded-2xl" />
    );

  if (!hasFeature(feature)) {
    return (
      fallback || (
        // `@container`: the gate adapts to the space it is given, a full unlock card in a screen or section,
        // just a small lock chip on something tiny like an inline button.
        <div className="@container h-full">
          <div className="relative h-full @min-[12rem]:min-h-60">
            <div aria-hidden="true" inert className="pointer-events-none h-full opacity-40 blur-[2px] grayscale select-none">
              {children}
            </div>
            <div className={cn("absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] bg-linear-to-b from-background/30 to-background/75", layout === "section" ? "p-0" : "p-2 @min-[12rem]:p-4")}>
              {/* Tiny: a chip */}
              <button
                type="button"
                onClick={triggerUpgrade}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold shadow-float focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none @min-[12rem]:hidden"
              >
                <Lock className="size-3.5 text-primary-emphasis" aria-hidden="true" />
                Upgrade
              </button>

              {/* Roomy: say what is locked, why it is worth it, and offer the one action */}
              <section
                aria-label={`Unlock ${FEATURE_MAP[feature]}`}
                data-cy="premium-gate"
                className={cn(
                  "hidden w-full flex-col items-center gap-4 border border-border bg-card/90 p-5 text-center shadow-float backdrop-blur-md @min-[12rem]:flex @min-[28rem]:p-6",
                  layout === "section" ? "h-full justify-center rounded-2xl" : "max-w-sm rounded-3xl",
                )}
              >
                <span className="icon-tile size-12 rounded-2xl text-primary-emphasis" aria-hidden="true">
                  <Lock className="size-5" strokeWidth={1.75} />
                </span>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold tracking-tight">Unlock {FEATURE_MAP[feature]}</h3>
                  <p className="text-sm text-muted-foreground">{GATE_BLURB[feature]}</p>
                </div>
                <Button className="h-11 w-full rounded-full text-sm font-semibold sm:max-w-xs" data-cy="premium-gate-upgrade" onClick={triggerUpgrade}>
                  <Crown className="size-4" aria-hidden="true" />
                  Upgrade to Premium
                </Button>
              </section>
            </div>
          </div>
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
        "px-2 py-0.5 rounded-full bg-warning text-warning-foreground text-[11px] font-semibold",
        className,
      )}
    >
      Premium
    </div>
  );
}

function cn(...classes: (string | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}
