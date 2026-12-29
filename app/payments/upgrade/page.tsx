"use client";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Row } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PremiumDialog, planKind, priceOf, rupees } from "@/features/premium/components/premium-dialog";
import { usePricing } from "@/features/premium/hooks/usePricing";
import { premiumService } from "@/features/premium/services/premium.service";
import {
  RazorpayFailure,
  RazorpayOptions,
  RazorpayResponse,
} from "@/features/premium/types";
import { useAuth } from "@/providers/AuthProvider";
import { auth, getGoogleRedirectResult, signInWithGoogleRedirect } from "@/lib/firebase/auth";
import { signInWithGoogleElectron } from "@/lib/firebase/auth-electron";
import { signInWithGoogleWebPopup } from "@/lib/firebase/auth-web-popup";
import { useDesktop } from "@/hooks/useDesktop";
import { API_BASE } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { ArrowRight, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import { useEffect, useState } from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";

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
    getGoogleRedirectResult().catch((err: unknown) => {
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
        name: "Zenso",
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
      <div className="flex min-h-dvh items-center justify-center">
        <Loader2 className="size-8 animate-spin" aria-label="Loading" />
      </div>
    );
  }

  const plan = planId ? pricing?.plans[planId] : undefined;
  const kind = planId ? planKind(planId) : "yearly";
  const price = plan ? rupees(priceOf(plan)) : "";
  const renews = () => {
    const date = new Date();
    if (kind === "yearly") date.setFullYear(date.getFullYear() + 1);
    else date.setMonth(date.getMonth() + 1);
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  };
  const title = !firebaseUser
    ? "Sign in with Google to continue"
    : plan
      ? `${price} ${{ yearly: "for a year", monthly: "a month", lifetime: "for life" }[kind]}`
      : "Which plan?";

  return (
    <main className="min-h-dvh bg-background">
      {firebaseUser && <Script src="https://checkout.razorpay.com/v1/checkout.js" />}

      {/* Not modal: Razorpay's own overlay has to take the clicks and the focus. */}
      <ResponsiveDialog open={!showSuccess} onOpenChange={(open) => !open && router.back()} modal={false}>
        <ResponsiveDialogContent data-cy="upgrade-dialog" onInteractOutside={(e) => e.preventDefault()}>
          <ResponsiveDialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="sr-only">Checkout</DialogDescription>
          </ResponsiveDialogHeader>

          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            {!firebaseUser ? (
              <p>
                Premium purchases are tied to a Google-linked account so your subscription can sync across devices. Your
                local data on this device stays exactly as it is.
              </p>
            ) : !plan ? (
              <p>No plan was selected. Please go back and choose a plan.</p>
            ) : (
              <>
                <Row
                  title="Plan"
                  end={
                    <Select value={plan.id} onValueChange={(id) => router.replace(`/payments/upgrade?plan=${id}`)}>
                      <SelectTrigger aria-label="Plan" data-cy="upgrade-plan" disabled={loading} className="border-0 bg-transparent px-0 text-[1.0625rem] font-semibold shadow-none dark:bg-transparent">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(pricing?.plans ?? {}).map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  }
                />
                <Row title="Renews on" value={kind === "lifetime" ? "Never" : renews()} />
                {user?.email && <Row title="Account" value={<span className="text-[1.0625rem] font-semibold tracking-normal wrap-anywhere whitespace-normal">{user.email}</span>} />}
                <p className="mt-3 text-[0.9375rem] text-muted-foreground">
                  Razorpay opens to take the payment: UPI, card or net banking.
                </p>
              </>
            )}
            {error && (
              <p role="alert" className="mt-3 font-semibold text-destructive">
                {error}
              </p>
            )}
          </div>

          <ResponsiveDialogFooter>
            {!firebaseUser ? (
              <Button size="lg" icon={<ArrowRight />} onClick={handleGoogleSignIn} disabled={googleLoading}>
                {googleLoading ? "Signing in…" : "Sign in with Google"}
              </Button>
            ) : (
              <Button size="lg" icon={<ArrowRight />} onClick={handlePayment} disabled={loading || !planId} data-cy="upgrade-pay">
                {loading ? "Processing…" : `Pay ${price}`}
              </Button>
            )}
            <Button variant="ghost" onClick={() => router.back()}>
              Another plan
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <PremiumDialog open={showSuccess} onOpenChange={setShowSuccess} variant="success" onContinue={() => router.push("/")} />
    </main>
  );
}
