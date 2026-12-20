"use client";

import { usePricing } from "../hooks/usePricing";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Check, CheckCircle2, Crown, ShieldCheck, WifiOff } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import type { PricingPlan } from "../types";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";

interface PremiumDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variant: "plans" | "success";
  onContinue?: () => void;
}

export function PremiumDialog({
  open,
  onOpenChange,
  variant,
  onContinue,
}: PremiumDialogProps) {
  const { pricing, loading } = usePricing();
  const router = useRouter();

  if (variant === "success") {
    return (
      <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent className="sm:max-w-md overflow-hidden rounded-3xl border-none bg-background p-0">
          <div className="flex flex-col items-center justify-center p-8 text-center space-y-6">
            <div className="relative">
              <div className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
              <div className="relative bg-primary rounded-full p-4 text-primary-foreground">
                <CheckCircle2 className="size-12" aria-hidden="true" />
              </div>
            </div>

            <ResponsiveDialogHeader>
              <DialogTitle className="text-[1.75rem] font-bold leading-tight tracking-tight">
                Premium Activated
              </DialogTitle>
              <DialogDescription className="text-[0.9375rem] leading-relaxed pt-2">
                You now have access to all premium features, including advanced
                analytics, AI insights, and cloud sync.
              </DialogDescription>
            </ResponsiveDialogHeader>

            <Button
              className="w-full h-12 rounded-2xl text-base font-semibold"
              onClick={onContinue}
            >
              Continue
            </Button>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    );
  }

  if (loading) {
    return (
      <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent className="sm:max-w-6xl max-h-[90vh] md:max-h-[72vh] overflow-y-auto rounded-3xl border-none bg-background p-0">
          <ResponsiveDialogHeader className="sr-only">
            <DialogTitle>Loading Pricing Plans</DialogTitle>
          </ResponsiveDialogHeader>
          <div className="flex h-96 items-center justify-center">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Loading pricing plans...
            </span>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    );
  }

  const monthly = pricing?.plans["premium-monthly"];
  const yearly = pricing?.plans["premium-yearly"];
  const lifetime = pricing?.plans["premium-lifetime"];

  if (!monthly || !yearly || !lifetime) {
    return (
      <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
        <ResponsiveDialogContent className="sm:max-w-6xl max-h-[90vh] md:max-h-[72vh] overflow-y-auto rounded-3xl border-none bg-background p-0">
          <ResponsiveDialogHeader className="sr-only">
            <DialogTitle>Unable to Load Plans</DialogTitle>
          </ResponsiveDialogHeader>
          <div className="p-6 h-full">
            <EmptyState
              icon={WifiOff}
              title="Unable to load plans"
              description="We're having trouble fetching the latest premium plans. Please check your internet connection and try again."
              action={{
                label: "Try Again",
                onClick: () => window.location.reload(),
              }}
            />
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    );
  }

  return (
    <PlansView
      open={open}
      onOpenChange={onOpenChange}
      plans={[
        { plan: lifetime, kind: "lifetime" },
        { plan: yearly, kind: "yearly" },
        { plan: monthly, kind: "monthly" },
      ]}
      onChoose={(id) => router.push(`/payments/upgrade?plan=${id}`)}
    />
  );
}

type PlanKind = "lifetime" | "yearly" | "monthly";

const PLAN_COPY: Record<PlanKind, { tagline: string; cta: string; unit: string }> = {
  lifetime: { tagline: "Pay once, own forever", cta: "Get lifetime access", unit: "" },
  yearly: { tagline: "Best for consistent growth", cta: "Continue with yearly", unit: "/yr" },
  monthly: { tagline: "Try it, cancel anytime", cta: "Continue with monthly", unit: "/mo" },
};

/** What a plan costs today: the lifetime plan can carry an offer price. */
function priceOf(plan: PricingPlan, kind: PlanKind) {
  return kind === "lifetime" && plan.offerEnabled && plan.offerPrice != null
    ? plan.offerPrice
    : plan.actualPrice;
}

function PlansView({
  open,
  onOpenChange,
  plans,
  onChoose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plans: { plan: PricingPlan; kind: PlanKind }[];
  onChoose: (planId: string) => void;
}) {
  const groupId = useId();
  const [selectedId, setSelectedId] = useState(plans[0].plan.id);
  const selected = plans.find((p) => p.plan.id === selectedId) ?? plans[0];

  // What the yearly plan saves against paying monthly for a year.
  const monthly = plans.find((p) => p.kind === "monthly")?.plan;
  const yearly = plans.find((p) => p.kind === "yearly")?.plan;
  const yearlySaving =
    monthly && yearly ? Math.round(monthly.actualPrice * 12 - yearly.actualPrice) : 0;
  const yearlySavingPct =
    monthly && yearlySaving > 0 ? Math.round((yearlySaving / (monthly.actualPrice * 12)) * 100) : 0;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        data-cy="premium-plans"
        className="flex max-h-[92vh] flex-col gap-0 overflow-hidden rounded-3xl border-none bg-background p-0 sm:max-w-4xl md:max-h-[85vh]"
      >
        <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[0.9fr_1.1fr]">
          {/* Pitch: what Premium is, and what the chosen plan includes (desktop) */}
          <section className="relative shrink-0 overflow-hidden bg-primary/8 px-5 pt-6 pb-5 md:px-8 md:py-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-16 size-64 rounded-full bg-primary/15 blur-3xl"
            />
            <ResponsiveDialogHeader className="relative space-y-3 text-left">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-float">
                <Crown className="size-6" aria-hidden="true" />
              </span>
              <DialogTitle className="text-[1.75rem] leading-[1.15] font-bold tracking-tight">
                Unlock Pulse Premium
              </DialogTitle>
              <DialogDescription className="text-[0.9375rem] leading-relaxed">
                Go deeper on your money, health and goals.
              </DialogDescription>
            </ResponsiveDialogHeader>

            <div className="relative mt-8 hidden md:block">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Included in {selected.plan.name}
              </p>
              <FeatureList features={selected.plan.features} />
            </div>
          </section>

          {/* Plans + the one action */}
          <section className="flex min-h-0 flex-1 flex-col">
            {/* md:pt-16 leaves a clear strip for the dialog's close button, so it never sits on a plan card */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8 md:pt-16 md:pb-8">
              <div
                role="radiogroup"
                aria-label="Choose a plan"
                className="space-y-3"
              >
                {plans.map(({ plan, kind }) => {
                  const checked = plan.id === selectedId;
                  const price = priceOf(plan, kind);
                  const badge =
                    kind === "lifetime"
                      ? plan.offerLabel || "Best value"
                      : kind === "yearly" && yearlySavingPct > 0
                        ? `Save ${yearlySavingPct}%`
                        : null;
                  return (
                    <label
                      key={plan.id}
                      className={cn(
                        "relative flex min-h-18 cursor-pointer items-center gap-3 rounded-2xl border bg-card p-4 transition-colors",
                        "has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background",
                        checked
                          ? "border-primary bg-primary/6 ring-1 ring-primary/30"
                          : "border-border hover:border-foreground/25",
                      )}
                    >
                      <input
                        type="radio"
                        name={groupId}
                        value={plan.id}
                        checked={checked}
                        onChange={() => setSelectedId(plan.id)}
                        data-cy={`premium-plan-${kind}`}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                          checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
                        )}
                      >
                        {checked && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-semibold">{plan.name}</span>
                          {badge && (
                            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                              {badge}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {PLAN_COPY[kind].tagline}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-xl font-bold tracking-tight tabular-nums">
                          ₹{price}
                          <span className="text-sm font-normal text-muted-foreground">{PLAN_COPY[kind].unit}</span>
                        </span>
                        {kind === "lifetime" && plan.offerEnabled && plan.offerPrice != null && (
                          <span className="block text-xs text-muted-foreground line-through tabular-nums">
                            ₹{plan.actualPrice}
                          </span>
                        )}
                        {kind === "yearly" && yearlySaving > 0 && (
                          <span className="block text-xs text-success tabular-nums">Save ₹{yearlySaving}</span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* On phones the pitch panel is short, so the included list follows the plans */}
              <div className="mt-6 md:hidden">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Included in {selected.plan.name}
                </p>
                <FeatureList features={selected.plan.features} />
              </div>
            </div>

            <div className="shrink-0 border-t border-border bg-background px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8 md:pb-6">
              <Button
                className="h-12 w-full text-base font-semibold"
                data-cy="premium-continue"
                onClick={() => onChoose(selected.plan.id)}
              >
                {PLAN_COPY[selected.kind].cta} · ₹{priceOf(selected.plan, selected.kind)}
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Secure payment by Razorpay
                {selected.kind !== "lifetime" && " · Cancel anytime"}
              </p>
            </div>
          </section>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function FeatureList({ features }: { features: string[] }) {
  return (
    <ul className="mt-3 space-y-2.5">
      {features.map((f) => (
        <li key={f} className="flex items-start gap-2.5 text-sm">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          <span>{f}</span>
        </li>
      ))}
    </ul>
  );
}
