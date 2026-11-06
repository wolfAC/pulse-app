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
import { auth, signInWithGoogleRedirect } from "@/lib/firebase/auth";
import { signInWithGoogleElectron } from "@/lib/firebase/auth-electron";
import { signInWithGoogleWebPopup } from "@/lib/firebase/auth-web-popup";
import { useDesktop } from "@/hooks/useDesktop";
import { API_BASE } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import { useEffect, useState } from "react";
import { onAuthStateChanged, getRedirectResult, type User as FirebaseUser } from "firebase/auth";

export default function UpgradePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planId = searchParams.get("plan");
  const { pricing, loading: pricingLoading } = usePricing();
  const { user, loading: authLoading, refreshProfile } = useAuth();
  const { toast } = useToast();
  const { isDesktop, isTWA } = useDesktop();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  // Premium purchases are verified server-side via a Firebase ID token
  // (src/lib/auth-server.ts) and premium status is synced through Firestore
  // keyed by Firebase uid — neither works for a local/PIN-only session
  // (the app's default, Google-free onboarding path), so checkout is gated
  // on an actual Firebase-authenticated user rather than just `user` above.
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthChecked(true);
    });
    return unsubscribe;
  }, []);

  // TWA/Android sign-in returns via a full-page redirect back to this page.
  useEffect(() => {
    getRedirectResult(auth).catch((err: unknown) => {
      console.error("Google redirect sign-in error:", err);
      toast({
        variant: "destructive",
        title: "Google sign-in failed",
        description: "Please try again.",
      });
    });
  }, [toast]);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      if (isDesktop) {
        await signInWithGoogleElectron();
      } else if (isTWA) {
        await signInWithGoogleRedirect();
      } else {
        await signInWithGoogleWebPopup();
      }
    } catch (err: unknown) {
      console.error("Google sign-in error:", err);
      toast({
        variant: "destructive",
        title: "Google sign-in failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePayment = async () => {
    if (!planId || !pricing) {
      setError("Pricing information not available");
      toast({
        variant: "destructive",
        title: "Unable to start checkout",
        description: "Pricing information not available. Please try again.",
      });
      return;
    }

    const plan = pricing.plans[planId];
    if (!plan) {
      setError("Invalid plan selected");
      toast({
        variant: "destructive",
        title: "Unable to start checkout",
        description: "Invalid plan selected.",
      });
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (!user) throw new Error("You must be logged in to upgrade");

      // The create-order/verify routes authenticate via getAuthenticatedUser()
      // (src/lib/auth-server.ts), which requires this Bearer token — without
      // it every request 401s regardless of the client-side `user` above.
      // The page's own render guard (see the `!firebaseUser` branch below)
      // keeps the Pay button from being reachable without one; this is a
      // defensive backstop, not the primary gate.
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken)
        throw new Error("Sign in with Google to complete your purchase");

      // 1. Create secure order via API
      const response = await fetch(`${API_BASE}/api/payment/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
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
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            if (verifyRes.ok) {
              // Payment is verified server-side at this point, so the user
              // must see success no matter what happens next. Show it now,
              // before the local sync — a hiccup below must never downgrade
              // this into a "payment failed" message.
              setShowSuccess(true);
              setLoading(false);

              // Sync local state and refresh auth profile. Best-effort only:
              // failures here don't mean the payment failed (it already
              // succeeded), so they get a soft toast instead of the
              // destructive payment-error state.
              try {
                await premiumService.syncPremiumStatus();
                await refreshProfile();
              } catch (syncErr) {
                console.error("Post-payment sync failed:", syncErr);
                toast({
                  title: "Payment confirmed",
                  description:
                    "We're still finishing setup on this device. Your premium access is active — reopen the app if it doesn't appear shortly.",
                });
              }
              return;
            }
            setError("Payment verification failed. Please contact support.");
            toast({
              variant: "destructive",
              title: "Payment verification failed",
              description: "Please contact support.",
            });
            setLoading(false);
          } catch {
            setError(
              "Could not confirm your payment. If you were charged, contact support.",
            );
            toast({
              variant: "destructive",
              title: "Could not confirm payment",
              description: "If you were charged, contact support.",
            });
            setLoading(false);
          }
        },
        prefill: {
          email: user.email,
        },
        theme: {
          // Keep in sync with --primary in app/globals.css (Razorpay's SDK
          // requires a static hex string — it can't consume CSS variables).
          color: "#006EDC",
        },
        modal: {
          // User closed the checkout without paying — not an error, so (per
          // the same convention as Drive connection cancellation) this stays
          // inline-only and doesn't fire a destructive toast.
          ondismiss() {
            setError("Payment cancelled. You can try again anytime.");
            setLoading(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (response: RazorpayFailure) => {
        const description =
          response.error?.description ||
          "Payment failed. Please try another method.";
        setError(description);
        toast({
          variant: "destructive",
          title: "Payment failed",
          description,
        });
        setLoading(false);
      });
      rzp.open();
      // NOTE: no `finally { setLoading(false) }` here — the button must stay
      // disabled/spinning while the Razorpay overlay is open. Loading is only
      // cleared above at a definitive terminal outcome (success, verify
      // failure, dismiss, payment.failed) or below for pre-checkout errors.
    } catch (err: unknown) {
      const description =
        err instanceof Error ? err.message : "An unexpected error occurred";
      setError(description);
      toast({
        variant: "destructive",
        title: "Payment error",
        description,
      });
      setLoading(false);
    }
  };

  if (pricingLoading || !authChecked || authLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center p-4 bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] bg-background">
        <div className="w-full max-w-md space-y-8 text-center">
          <div className="space-y-2">
            <h1 className="text-[1.75rem] font-bold leading-tight tracking-[-0.025em]">
              Sign in with Google to continue
            </h1>
            <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
              Premium purchases are tied to a Google-linked account so your
              subscription can sync across devices. Your local data on this
              device stays exactly as it is.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <Button
              className="w-full h-12 rounded-2xl text-base font-semibold"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
            >
              {googleLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Signing
                  in...
                </>
              ) : (
                "Sign in with Google"
              )}
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="w-full"
              onClick={() => router.back()}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Plans
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] bg-background">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />

      <div className="w-full max-w-md space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-[-0.025em]">
            Complete Your Upgrade
          </h1>
          {!planId ? (
            <p className="text-destructive font-medium">
              No plan was selected. Please go back and choose a plan.
            </p>
          ) : (
            <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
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
            className="w-full h-12 rounded-2xl text-base font-semibold"
            onClick={handlePayment}
            disabled={loading || !planId}
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Processing...
              </>
            ) : (
              "Pay Now"
            )}
          </Button>

          <Button
            variant="ghost"
            size="lg"
            className="w-full"
            onClick={() => router.back()}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Plans
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-destructive/10 text-destructive text-sm border border-destructive/20"
          >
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
