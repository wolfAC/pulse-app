export const PREMIUM_FEATURES = {
  DRIVE_SYNC: "drive_sync",
  AI_INSIGHTS: "ai_insights",
  PDF_IMPORT: "pdf_import",
  ADVANCED_ANALYTICS: "advanced_analytics",
} as const;

export type PremiumFeature = typeof PREMIUM_FEATURES[keyof typeof PREMIUM_FEATURES];

// Mapping from internal feature IDs to Firestore feature list strings
export const FEATURE_MAP: Record<PremiumFeature, string> = {
  [PREMIUM_FEATURES.DRIVE_SYNC]: "Drive Sync",
  [PREMIUM_FEATURES.AI_INSIGHTS]: "AI Insights",
  [PREMIUM_FEATURES.PDF_IMPORT]: "PDF Import",
  [PREMIUM_FEATURES.ADVANCED_ANALYTICS]: "Advanced Analytics",
};

export interface PremiumStatus {
  isPremium: boolean;
  plan?: string;
  expiresAt?: string;
}

/**
 * Check if a user has access to a specific premium feature.
 * Now checks the specific plan's feature list.
 */
export function hasPremiumFeature(
  status: PremiumStatus,
  planFeatures: string[] | undefined,
  feature: PremiumFeature
): boolean {
  if (!status.isPremium) return false;
  if (!planFeatures) return status.isPremium; // Fallback to global premium if plan details not available

  const featureName = FEATURE_MAP[feature];
  return planFeatures.includes(featureName);
}
