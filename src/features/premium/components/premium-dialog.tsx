"use client";

import { ArrowRight, Check, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LogoLoader } from "@/components/ui/logo-loader";
import { Block, Row } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { cn } from "@/lib/utils";
import { usePricing } from "../hooks/usePricing";
import type { PricingPlan } from "../types";

interface PremiumDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variant: "plans" | "success";
  onContinue?: () => void;
}

export type PlanKind = "yearly" | "monthly" | "lifetime";

export const planKind = (planId: string): PlanKind =>
  planId.endsWith("lifetime") ? "lifetime" : planId.endsWith("yearly") ? "yearly" : "monthly";

/** What a plan costs today: the lifetime plan can carry an offer price. */
export function priceOf(plan: PricingPlan) {
  return planKind(plan.id) === "lifetime" && plan.offerEnabled && plan.offerPrice != null ? plan.offerPrice : plan.actualPrice;
}

export const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

export function PremiumDialog({ open, onOpenChange, variant, onContinue }: PremiumDialogProps) {
  const { pricing, loading } = usePricing();
  const router = useRouter();

  if (variant === "success") {
    return (
      <ResponsiveDialog open={open} onOpenChange={onOpenChange} ask>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Premium Activated</DialogTitle>
            <DialogDescription>Everything in Zenso is open to you now.</DialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <Button size="lg" icon={<ArrowRight />} onClick={onContinue}>
              Continue
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    );
  }

  const plans = pricing
    ? ["premium-yearly", "premium-monthly", "premium-lifetime"].flatMap((id) => (pricing.plans[id] ? [pricing.plans[id]] : []))
    : [];

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent data-cy="premium-plans">
        <ResponsiveDialogHeader lead="Plans">
          <DialogTitle>Premium</DialogTitle>
          <DialogDescription>Unlock everything Zenso can do.</DialogDescription>
        </ResponsiveDialogHeader>
        {plans.length === 3 ? (
          <Plans plans={plans} onChoose={(id) => router.push(`/payments/upgrade?plan=${id}`)} />
        ) : loading ? (
          <div className="grid flex-1 place-items-center">
            <LogoLoader />
          </div>
        ) : (
          <>
            <p className="px-5">We could not load the plans. Check your internet connection and try again.</p>
            <ResponsiveDialogFooter>
              <Button size="lg" icon={<RefreshCw />} onClick={() => window.location.reload()}>
                Try again
              </Button>
            </ResponsiveDialogFooter>
          </>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function Plans({ plans, onChoose }: { plans: PricingPlan[]; onChoose: (planId: string) => void }) {
  const groupId = useId();
  const [selectedId, setSelectedId] = useState(plans[0].id);
  const selected = plans.find((p) => p.id === selectedId) ?? plans[0];
  const monthly = plans.find((p) => planKind(p.id) === "monthly");

  const tagline = (plan: PricingPlan) => {
    const kind = planKind(plan.id);
    if (kind === "monthly") return "Cancel any time";
    if (kind === "lifetime") return plan.offerLabel || "Pay once, keep it";
    const saving = monthly ? Math.round(monthly.actualPrice * 12 - plan.actualPrice) : 0;
    return saving > 0 ? `Save ${rupees(saving)}` : `${rupees(Math.round(plan.actualPrice / 12))} a month`;
  };

  return (
    <>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
        <div role="radiogroup" aria-label="Choose a plan" className="grid grid-cols-2 gap-1.5">
          {plans.map((plan) => {
            const kind = planKind(plan.id);
            const checked = plan.id === selectedId;
            return (
              <label
                key={plan.id}
                className={cn(
                  "flex cursor-pointer flex-col px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2",
                  checked ? "bg-foreground text-background" : "bg-background/60",
                  kind === "lifetime" && "col-span-2 flex-row items-center justify-between gap-3",
                )}
              >
                <input type="radio" name={groupId} value={plan.id} checked={checked} onChange={() => setSelectedId(plan.id)} data-cy={`premium-plan-${kind}`} className="sr-only" />
                <span className={cn("flex flex-col", kind !== "lifetime" && "contents")}>
                  <span className="font-semibold">{plan.name}</span>
                  {kind === "lifetime" && <span className="text-[0.9375rem] opacity-75">{tagline(plan)}</span>}
                </span>
                <span className="text-[1.75rem] leading-tight font-bold tracking-[-0.045em] tabular-nums">
                  {priceOf(plan) !== plan.actualPrice && <s className="mr-2 text-base font-medium opacity-60">{rupees(plan.actualPrice)}</s>}
                  {rupees(priceOf(plan))}
                </span>
                {kind !== "lifetime" && <span className="text-[0.9375rem] opacity-75">{tagline(plan)}</span>}
              </label>
            );
          })}
        </div>
        <Block title="What you get">
          {selected.features.map((f) => (
            <Row key={f} icon={Check} title={f} className="min-h-14" />
          ))}
        </Block>
      </div>
      <ResponsiveDialogFooter>
        <p className="text-[0.9375rem] text-muted-foreground">
          Secure payment by Razorpay.{planKind(selected.id) !== "lifetime" && " Cancel any time."}
        </p>
        <Button size="lg" icon={<ArrowRight />} data-cy="premium-continue" onClick={() => onChoose(selected.id)}>
          Get Premium
        </Button>
      </ResponsiveDialogFooter>
    </>
  );
}
