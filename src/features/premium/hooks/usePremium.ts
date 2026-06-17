"use client";

import { PremiumStatus, hasPremiumFeature, PremiumFeature } from "@/lib/premium";
import { useAuth } from "@/providers/AuthProvider";
import { usePricing } from "./usePricing";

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

  const premiumStatus: PremiumStatus = {
    isPremium: user?.planId !== "free" && !isPlanExpired,
    plan: user?.planId,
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
