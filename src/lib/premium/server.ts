import { getAdminDb } from "@/lib/firebase/admin";
import { adminFirestoreUtils } from "@/lib/firebase/admin-utils";
import { FEATURE_MAP, PremiumFeature } from "./index";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type GrantResult =
  | { ok: true; alreadyGranted: boolean }
  | { ok: false; reason: "plan_not_found" | "unsupported_duration" };

/**
 * Grants a premium plan to a user after a payment has been confirmed.
 *
 * The plan id must originate from a trusted source (the order notes), never
 * the client. The write is idempotent: replaying the same paymentId is a
 * no-op, so the checkout handler and the webhook can both call this safely.
 */
export async function grantPlanToUser(
  userId: string,
  planId: string,
  paymentId: string,
): Promise<GrantResult> {
  const planData = await adminFirestoreUtils.getPricingPlan(planId);
  if (!planData) return { ok: false, reason: "plan_not_found" };

  const now = Date.now();
  let expiresAt: number | null;
  if (planId.includes("monthly")) {
    expiresAt = now + 30 * MS_PER_DAY;
  } else if (planId.includes("yearly")) {
    expiresAt = now + 365 * MS_PER_DAY;
  } else if (planId.includes("lifetime")) {
    expiresAt = null; // Lifetime doesn't expire
  } else {
    // Refuse rather than silently granting forever.
    return { ok: false, reason: "unsupported_duration" };
  }

  // Idempotency: if this exact payment was already recorded, do nothing.
  const db = await getAdminDb();
  const userSnap = await db.collection("users").doc(userId).get();
  if (userSnap.exists && userSnap.data()?.paymentId === paymentId) {
    return { ok: true, alreadyGranted: true };
  }

  await adminFirestoreUtils.updateUserProfile(userId, {
    planId,
    purchasedAt: now,
    planExpiresAt: expiresAt,
    paymentId,
  });

  return { ok: true, alreadyGranted: false };
}

export async function hasPremiumFeatureServer(
  uid: string,
  feature: PremiumFeature,
): Promise<boolean> {
  const db = await getAdminDb();

  // 1. Get user profile to find their plan
  const userDoc = await db.collection("users").doc(uid).get();
  if (!userDoc.exists) return false;

  const userData = userDoc.data();
  const planId = userData?.planId;

  if (!planId || planId === "free") return false;

  // Enforce expiry: lifetime plans have planExpiresAt === null; monthly/yearly have a number
  const planExpiresAt = userData?.planExpiresAt;
  if (planExpiresAt !== null && planExpiresAt !== undefined && Date.now() > planExpiresAt) {
    return false;
  }

  // 2. Get the plan details from the pricing collection
  const planDoc = await db.collection("pricing").doc(planId).get();
  if (!planDoc.exists) return true; // Fallback: if premium but plan not found, grant access

  const planData = planDoc.data();
  const features = planData?.features as string[] | undefined;

  if (!features) return true; // Fallback

  const featureName = FEATURE_MAP[feature];
  return features.includes(featureName);
}
