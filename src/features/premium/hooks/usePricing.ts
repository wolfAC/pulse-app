"use client";

import { useQuery } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";

import { pricingService } from "../services/pricing.service";

export function usePricing() {
  const query = useQuery({
    queryKey: keys.premium.pricing,
    queryFn: () => pricingService.getPricing(),
    staleTime: 60 * 60 * 1000,
  });

  return {
    pricing: query.data ?? null,
    loading: query.isPending,
    error: query.error ? query.error.message || "Failed to load pricing" : null,
  };
}
