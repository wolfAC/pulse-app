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
import { Check, WifiOff, CheckCircle2 } from "lucide-react";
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
                <CheckCircle2 className="size-12" />
              </div>
            </div>

            <ResponsiveDialogHeader>
              <DialogTitle className="text-3xl font-bold tracking-tight">
                Premium Activated
              </DialogTitle>
              <DialogDescription className="text-base pt-2">
                You now have access to all premium features, including advanced
                analytics, AI insights, and cloud sync.
              </DialogDescription>
            </ResponsiveDialogHeader>

            <Button className="w-full h-12 text-lg" onClick={onContinue}>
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
        <ResponsiveDialogContent className="sm:max-w-6xl max-h-[90vh] overflow-y-auto rounded-3xl border-none bg-background p-0">
          <ResponsiveDialogHeader className="sr-only">
            <DialogTitle>Loading Pricing Plans</DialogTitle>
          </ResponsiveDialogHeader>
          <div className="flex h-96 items-center justify-center">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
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
        <ResponsiveDialogContent className="sm:max-w-6xl max-h-[90vh] overflow-y-auto rounded-3 border-none bg-background p-0">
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

  const isLifetimeOffer = lifetime.offerEnabled;
  const lifetimeActual = lifetime.actualPrice;
  const lifetimeOffer = lifetime.offerPrice;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="sm:max-w-screen-2xl max-h-[90vh] overflow-hidden rounded-3xl border-none bg-background p-0 flex flex-col">
        <ResponsiveDialogHeader className="p-4 sm:p-6 text-center space-y-2 shrink-0">
          <DialogTitle className="text-2xl sm:text-3xl font-bold tracking-tight">
            Unlock Pulse Premium
          </DialogTitle>
          <DialogDescription className="text-base">
            Take control of your life with advanced analytics, cloud sync, and
            AI insights.
          </DialogDescription>
        </ResponsiveDialogHeader>

        <div className="overflow-y-auto flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 p-3 sm:p-6 pt-0">
            {/* Yearly Plan */}
            <div className="flex flex-col p-4 sm:p-6 rounded-2xl border bg-muted/30 space-y-4 sm:space-y-6">
              <div className="space-y-1">
                <h3 className="font-bold text-lg">{yearly.name}</h3>
                <p className="text-xs text-muted-foreground">
                  Best for consistent growth
                </p>
              </div>
              <div className="text-3xl font-bold">
                ₹{yearly.actualPrice}
                <span className="text-sm font-normal text-muted-foreground">
                  /yr
                </span>
              </div>
              <ul className="space-y-3 flex-1">
                {yearly.features.map((f) => (
                  <FeatureItem key={f} text={f} />
                ))}
              </ul>
              <Button
                variant="outline"
                className="w-full h-12"
                onClick={() =>
                  router.push("/payments/upgrade?plan=premium-yearly")
                }
              >
                Upgrade
              </Button>
            </div>

            {/* Lifetime Plan - Highlighted */}
            <div className="flex flex-col p-4 sm:p-6 rounded-2xl border-2 border-primary bg-background shadow-xl relative lg:scale-105 z-10 space-y-4 sm:space-y-6">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[10px] font-bold uppercase px-3 py-1 rounded-full whitespace-nowrap">
                {lifetime.offerLabel || "Best Value"}
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-lg">{lifetime.name}</h3>
                <p className="text-xs text-muted-foreground">
                  Pay once, own forever
                </p>
              </div>
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold text-primary">
                  ₹{lifetimeOffer}
                </div>
                {isLifetimeOffer && (
                  <div className="text-sm text-muted-foreground line-through">
                    ₹{lifetimeActual}
                  </div>
                )}
              </div>
              <ul className="space-y-3 flex-1">
                {lifetime.features.map((f) => (
                  <FeatureItem key={f} text={f} />
                ))}
              </ul>
              <Button
                className="w-full h-12"
                onClick={() =>
                  router.push("/payments/upgrade?plan=premium-lifetime")
                }
              >
                Get Lifetime Access
              </Button>
            </div>

            {/* Monthly Plan */}
            <div className="flex flex-col p-4 sm:p-6 rounded-2xl border bg-muted/30 space-y-4 sm:space-y-6">
              <div className="space-y-1">
                <h3 className="font-bold text-lg">{monthly.name}</h3>
                <p className="text-xs text-muted-foreground">
                  Try it out risk-free
                </p>
              </div>
              <div className="text-3xl font-bold">
                ₹{monthly.actualPrice}
                <span className="text-sm font-normal text-muted-foreground">
                  /mo
                </span>
              </div>
              <ul className="space-y-3 flex-1">
                {monthly.features.map((f) => (
                  <FeatureItem key={f} text={f} />
                ))}
              </ul>
              <Button
                variant="outline"
                className="w-full h-12"
                onClick={() =>
                  router.push("/payments/upgrade?plan=premium-monthly")
                }
              >
                Upgrade
              </Button>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-muted/20 text-center">
            <p className="text-xs text-muted-foreground">
              Secure payment processed by Razorpay. Cancel anytime.
            </p>
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function FeatureItem({ text }: { text: string }) {
  return (
    <li className="flex items-center gap-2 text-sm text-muted-foreground">
      <Check className="size-3 text-primary" />
      {text}
    </li>
  );
}
