import { db } from "@/lib/firebase/firebase";
import { doc, setDoc } from "firebase/firestore";
import { User } from "@/db/types";

/**
 * Firebase User Repository
 * Handles syncing user profile data to Firestore.
 */
export const firebaseUserRepo = {
  /**
   * Syncs user profile data to Firestore.
   * @param uid The Firebase User ID.
   * @param updates The profile data to save.
   */
  async syncProfile(uid: string, updates: Partial<User>): Promise<void> {
    const userRef = doc(db, "users", uid);

    await setDoc(
      userRef,
      {
        ...updates,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  },
};
