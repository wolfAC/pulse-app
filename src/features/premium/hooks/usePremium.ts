"use client";

import { PremiumStatus, hasPremiumFeature, PremiumFeature } from "@/lib/premium";
import { useAuth } from "@/providers/AuthProvider";
import { usePricing } from "./usePricing";

export function usePremium() {
  const { user, loading: authLoading } = useAuth();
  const { pricing, loading: pricingLoading } = usePricing();

  const premiumStatus: PremiumStatus = {
    isPremium: user?.planId !== "free",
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
