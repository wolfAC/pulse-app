"use client";

import { Button } from "@/components/ui/button";
import { PremiumDialog } from "@/features/premium/components/premium-dialog";
import { usePricing } from "@/features/premium/hooks/usePricing";
import { premiumService } from "@/features/premium/services/premium.service";
import {
  RazorpayFailure,
  RazorpayOptions,
  RazorpayResponse,
} from "@/features/premium/types";
import { useAuth } from "@/providers/AuthProvider";
import { API_BASE } from "@/lib/api";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import { useState } from "react";

export default function UpgradePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planId = searchParams.get("plan");
  const { pricing, loading: pricingLoading } = usePricing();
  const { user, refreshProfile } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const handlePayment = async () => {
    if (!planId || !pricing) {
      setError("Pricing information not available");
      return;
    }

    const plan = pricing.plans[planId];
    if (!plan) {
      setError("Invalid plan selected");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (!user) throw new Error("You must be logged in to upgrade");

      // 1. Create secure order via API
      const response = await fetch(`${API_BASE}/api/payment/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });

      const orderData = await response.json();
      if (!response.ok)
        throw new Error(orderData.error || "Failed to create order");

      // 2. Razorpay Checkout
      if (typeof window === "undefined" || !window.Razorpay) {
        throw new Error(
          "Payment gateway is not yet available. Please refresh the page.",
        );
      }

      const options: RazorpayOptions = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Pulse App",
        description: `Upgrade to ${plan.name}`,
        order_id: orderData.orderId,
        async handler(response: RazorpayResponse) {
          // 3. Secure Verification. The server derives the plan from the order
          //    notes, so we only forward the Razorpay-signed fields.
          try {
            const verifyRes = await fetch(`${API_BASE}/api/payment/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            if (verifyRes.ok) {
              // Sync local state and refresh auth profile
              await premiumService.syncPremiumStatus();
              await refreshProfile();
              setShowSuccess(true);
              return;
            }
            setError("Payment verification failed. Please contact support.");
          } catch {
            setError(
              "Could not confirm your payment. If you were charged, contact support.",
            );
          }
        },
        prefill: {
          email: user.email,
        },
        theme: {
          color: "#3b82f6",
        },
        modal: {
          // User closed the checkout without paying — not an error.
          ondismiss() {
            setError("Payment cancelled. You can try again anytime.");
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (response: RazorpayFailure) => {
        setError(
          response.error?.description ||
            "Payment failed. Please try another method.",
        );
      });
      rzp.open();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred",
      );
    } finally {
      setLoading(false);
    }
  };

  if (pricingLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-background">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />

      <div className="w-full max-w-md space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            Complete Your Upgrade
          </h1>
          {!planId ? (
            <p className="text-destructive font-medium">
              No plan was selected. Please go back and choose a plan.
            </p>
          ) : (
            <p className="text-muted-foreground">
              You are upgrading to the{" "}
              <span className="font-semibold text-foreground capitalize">
                {pricing?.plans[planId]?.name || planId.replace("-", " ")}
              </span>{" "}
              plan.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Button
            className="w-full h-12 text-lg"
            onClick={handlePayment}
            disabled={loading || !planId}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Processing...
              </>
            ) : (
              "Pay Now"
            )}
          </Button>

          <Button
            variant="ghost"
            className="w-full"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Plans
          </Button>
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-destructive/10 text-destructive text-sm border border-destructive/20">
            {error}
          </div>
        )}
      </div>

      <PremiumDialog
        open={showSuccess}
        onOpenChange={setShowSuccess}
        variant="success"
        onContinue={() => router.push("/")}
      />
    </div>
  );
}
