"use client";

import { PremiumStatus } from "@/lib/premium";
import { useAuth } from "@/providers/AuthProvider";

export function usePremium() {
  const { user, loading } = useAuth();

  const premiumStatus: PremiumStatus = {
    isPremium: user?.premium ?? false,
    plan: user?.premiumPlan,
    expiresAt: user?.premiumExpiresAt,
  };

  return {
    premiumStatus,
    isLoading: loading,
  };
}
