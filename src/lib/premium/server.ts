import { getAdminDb } from "@/lib/firebase/admin";
import { FEATURE_MAP, PremiumFeature } from "./index";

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

  // 2. Get the plan details from the pricing collection
  const planDoc = await db.collection("pricing").doc(planId).get();
  if (!planDoc.exists) return true; // Fallback: if premium but plan not found, grant access

  const planData = planDoc.data();
  const features = planData?.features as string[] | undefined;

  if (!features) return true; // Fallback

  const featureName = FEATURE_MAP[feature];
  return features.includes(featureName);
}
