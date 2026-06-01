import { getAdminDb } from "./admin";

export const adminFirestoreUtils = {
  /**
   * Retrieves a pricing plan document from Firestore using Admin SDK.
   */
  async getPricingPlan(planId: string) {
    const db = await getAdminDb();
    const docSnap = await db.collection("pricing").doc(planId).get();
    return docSnap.exists ? docSnap.data() : null;
  },

  /**
   * Updates a user's profile in Firestore using Admin SDK.
   * Bypasses client-side security rules.
   */
  async updateUserProfile(uid: string, updates: Record<string, unknown>) {
    const db = await getAdminDb();
    await db.collection("users").doc(uid).set(updates, { merge: true });
  },

  /**
   * Sets subscription data for a user using Admin SDK.
   * Specifically for locking down the /subscriptions collection to server-only writes.
   */
  async setSubscription(uid: string, subData: Record<string, unknown>) {
    const db = await getAdminDb();
    await db.collection("subscriptions").doc(uid).set({
      ...subData,
      userId: uid,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
  },
};
