export const PREMIUM_FEATURES = {
  DRIVE_SYNC: "drive_sync",
  AI_INSIGHTS: "ai_insights",
  PDF_IMPORT: "pdf_import",
  ADVANCED_ANALYTICS: "advanced_analytics",
} as const;

export type PremiumFeature = typeof PREMIUM_FEATURES[keyof typeof PREMIUM_FEATURES];

export interface PremiumStatus {
  isPremium: boolean;
  plan?: string;
  expiresAt?: string;
}

/**
 * Check if a user has access to a specific premium feature.
 * This helper should be used in components and hooks to gate features.
 */
export function hasPremiumFeature(
  status: PremiumStatus,
  _feature: PremiumFeature
): boolean {
  // For now, any premium user gets all premium features.
  // This can be extended to a per-feature entitlement system.
  return status.isPremium;
}
