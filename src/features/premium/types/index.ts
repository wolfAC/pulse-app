export interface PricingPlan {
  enabled: boolean;
  actualPrice: number;
  offerPrice?: number;
  currency: string;
  offerEnabled?: boolean;
  offerLabel?: string;
}

export interface PremiumPricing {
  enabled: boolean;
  lifetime: PricingPlan;
  yearly: PricingPlan;
  monthly: PricingPlan;
  updatedAt: string;
}

export interface PricingCache {
  id: string;
  data: PremiumPricing;
  updatedAt: string;
}
