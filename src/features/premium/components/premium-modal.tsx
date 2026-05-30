"use client";

import { usePricing } from "../hooks/usePricing";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";

export function PremiumModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { pricing, loading } = usePricing();
  const router = useRouter();

  if (!open) return null;

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl overflow-hidden rounded-3xl border-none bg-background p-0">
          <div className="flex h-96 items-center justify-center">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Loading pricing plans...
            </span>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!pricing) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl overflow-hidden rounded-3xl border-none bg-background p-0">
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
        </DialogContent>
      </Dialog>
    );
  }

  const isLifetimeOffer = pricing.lifetime.offerEnabled;
  const lifetimeActual = pricing.lifetime.actualPrice;
  const lifetimeOffer = pricing.lifetime.offerPrice;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden rounded-3xl border-none bg-background p-0">
        <DialogHeader className="p-6 text-center space-y-2">
          <DialogTitle className="text-3xl font-bold tracking-tight">
            Unlock Pulse Premium
          </DialogTitle>
          <DialogDescription className="text-base">
            Take control of your life with advanced analytics, cloud sync, and AI insights.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 pt-0">
          {/* Yearly Plan */}
          <div className="flex flex-col p-6 rounded-2xl border bg-muted/30 space-y-6">
            <div className="space-y-1">
              <h3 className="font-bold text-lg">Yearly</h3>
              <p className="text-xs text-muted-foreground">Best for consistent growth</p>
            </div>
            <div className="text-3xl font-bold">
              ₹{pricing.yearly.actualPrice}<span className="text-sm font-normal text-muted-foreground">/yr</span>
            </div>
            <ul className="space-y-3 flex-1">
              <FeatureItem text="Google Drive Sync" />
              <FeatureItem text="AI-Powered Insights" />
              <FeatureItem text="PDF Export" />
              <FeatureItem text="Priority Support" />
            </ul>
            <Button variant="outline" className="w-full" onClick={() => router.push("/payments/upgrade?plan=yearly")}>
              Upgrade
            </Button>
          </div>

          {/* Lifetime Plan - Highlighted */}
          <div className="flex flex-col p-6 rounded-2xl border-2 border-primary bg-background shadow-xl relative scale-105 z-10 space-y-6">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[10px] font-bold uppercase px-3 py-1 rounded-full">
              {pricing.lifetime.offerLabel || "Best Value"}
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-lg">Lifetime</h3>
              <p className="text-xs text-muted-foreground">Pay once, own forever</p>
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
              <FeatureItem text="Everything in Yearly" />
              <FeatureItem text="Permanent Access" />
              <FeatureItem text="All Future Updates" />
              <FeatureItem text="Exclusive Badges" />
            </ul>
            <Button className="w-full" onClick={() => router.push("/payments/upgrade?plan=lifetime")}>
              Get Lifetime Access
            </Button>
          </div>

          {/* Monthly Plan */}
          <div className="flex flex-col p-6 rounded-2xl border bg-muted/30 space-y-6">
            <div className="space-y-1">
              <h3 className="font-bold text-lg">Monthly</h3>
              <p className="text-xs text-muted-foreground">Try it out risk-free</p>
            </div>
            <div className="text-3xl font-bold">
              ₹{pricing.monthly.actualPrice}<span className="text-sm font-normal text-muted-foreground">/mo</span>
            </div>
            <ul className="space-y-3 flex-al-1">
              <FeatureItem text="Google Drive Sync" />
              <FeatureItem text="AI-Powered Insights" />
              <FeatureItem text="PDF Export" />
              <FeatureItem text="Priority Support" />
            </ul>
            <Button variant="outline" className="w-full" onClick={() => router.push("/payments/upgrade?plan=monthly")}>
              Upgrade
            </Button>
          </div>
        </div>

        <div className="p-6 bg-muted/20 text-center">
          <p className="text-xs text-muted-foreground">
            Secure payment processed by Razorpay. Cancel anytime.
          </p>
        </div>
      </DialogContent>
    </Dialog>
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
