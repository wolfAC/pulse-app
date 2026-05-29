"use client";

import { useState, useEffect } from "react";
import { pricingService } from "../services/pricing.service";
import { PremiumPricing } from "../types";

export function usePricing() {
  const [pricing, setPricing] = useState<PremiumPricing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchPricing() {
      try {
        const data = await pricingService.getPricing();
        setPricing(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load pricing");
      } finally {
        setLoading(false);
      }
    }

    fetchPricing();
  }, []);

  return {
    pricing,
    loading,
    error,
  };
}
