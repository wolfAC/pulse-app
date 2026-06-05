export interface PricingPlan {
  id: string;
  name: string;
  actualPrice: number;
  offerPrice?: number;
  currency: string;
  razorpayPlanId: string | null;
  active: boolean;
  sortOrder: number;
  features: string[];
  offerEnabled?: boolean;
  offerLabel?: string;
}

export interface PremiumPricing {
  plans: Record<string, PricingPlan>;
  updatedAt: number;
}

export interface PricingCache {
  id: string;
  data: PremiumPricing;
  updatedAt: number;
}

export interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayOptions {
  key: string | undefined;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => Promise<void>;
  prefill: {
    email: string;
  };
  theme: {
    color: string;
  };
}

export interface RazorpayInstance {
  open: () => void;
}
