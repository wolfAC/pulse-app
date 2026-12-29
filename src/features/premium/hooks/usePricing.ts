"use client";

import { useQuery } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";

import { pricingService } from "../services/pricing.service";
import type { PremiumPricing } from "../types";

/** The stored plans are kept under their id but don't all repeat it inside. */
const withIds = (pricing: PremiumPricing): PremiumPricing =>
  ({ ...pricing, plans: Object.fromEntries(Object.entries(pricing.plans).map(([id, plan]) => [id, { ...plan, id }])) });

export function usePricing() {
  const query = useQuery({
    queryKey: keys.premium.pricing,
    queryFn: () => pricingService.getPricing(),
    staleTime: 60 * 60 * 1000,
    select: withIds,
  });

  return {
    pricing: query.data ?? null,
    loading: query.isPending,
    error: query.error ? query.error.message || "Failed to load pricing" : null,
  };
}
