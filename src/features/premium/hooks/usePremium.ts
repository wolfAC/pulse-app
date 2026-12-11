"use client";

import { PremiumStatus, hasPremiumFeature, PremiumFeature } from "@/lib/premium";
import { useAuth } from "@/providers/AuthProvider";
import { usePricing } from "./usePricing";

/**
 * Dev-only test hook: lets Cypress act as a premium user, because local accounts are always on
 * the free plan and the purchase flow needs a real Firebase sign-in. `NODE_ENV` is inlined at
 * build time, so this is removed from production builds.
 */
function isE2EPremiumOverride(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return typeof window !== "undefined" && window.localStorage.getItem("pulse:e2e-premium") === "1";
}

export function usePremium() {
  const { user, loading: authLoading } = useAuth();
  const { pricing, loading: pricingLoading } = usePricing();

  // Treat the plan as expired if planExpiresAt is in the past.
  // planExpiresAt is stored as epoch ms (number) in Firestore; UserModel types it as string
  // for legacy reasons, so coerce with Number() — NaN is falsy and will not trigger expiry.
  const planExpiresAt = user?.planExpiresAt;
  const planExpiresAtMs = planExpiresAt != null ? Number(planExpiresAt) : null;
  const isPlanExpired =
    planExpiresAtMs !== null && !Number.isNaN(planExpiresAtMs) && Date.now() > planExpiresAtMs;

  const e2ePremium = isE2EPremiumOverride();
  const premiumStatus: PremiumStatus = {
    isPremium: e2ePremium || (user?.planId !== "free" && !isPlanExpired),
    plan: e2ePremium ? "e2e-premium" : user?.planId,
    expiresAt: user?.planExpiresAt,
  };

  const hasFeature = (feature: PremiumFeature): boolean => {
    const userPlanId = premiumStatus.plan;
    const planFeatures = userPlanId && pricing ? pricing.plans[userPlanId]?.features : undefined;
    return hasPremiumFeature(premiumStatus, planFeatures, feature);
  };

  return {
    premiumStatus,
    hasFeature,
    isLoading: authLoading || pricingLoading,
  };
}
