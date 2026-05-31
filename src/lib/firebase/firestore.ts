import { db } from "./firebase";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  DocumentData,
} from "firebase/firestore";

export const firestoreUtils = {
  async setUserProfile(
    uid: string,
    data: Record<string, unknown>,
    retries = 3,
  ) {
    const userRef = doc(db, "users", uid);
    for (let i = 0; i < retries; i++) {
      try {
        return await setDoc(userRef, data as DocumentData, { merge: true });
      } catch (error: unknown) {
        if (i === retries - 1) throw error;
        const err = error as { message?: string; code?: string };
        if (err.message?.includes("offline") || err.code === "unavailable") {
          await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
          continue;
        }
        throw error;
      }
    }
  },

  async getUserProfile(uid: string, retries = 3) {
    const userRef = doc(db, "users", uid);
    for (let i = 0; i < retries; i++) {
      try {
        const docSnap = await getDoc(userRef);
        return docSnap.exists() ? docSnap.data() : null;
      } catch (error: unknown) {
        if (i === retries - 1) throw error;
        const err = error as { message?: string; code?: string };
        if (err.message?.includes("offline") || err.code === "unavailable") {
          await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
          continue;
        }
        throw error;
      }
    }
    return null;
  },

  async updateProfile(uid: string, updates: Record<string, unknown>) {
    const userRef = doc(db, "users", uid);
    return await updateDoc(userRef, updates as DocumentData);
  },

  async setSubscription(uid: string, subData: Record<string, unknown>) {
    const subRef = doc(db, "subscriptions", uid);
    return await setDoc(
      subRef,
      {
        ...subData,
        userId: uid,
        updatedAt: new Date().toISOString(),
      } as DocumentData,
      { merge: true },
    );
  },

  async getSubscription(uid: string) {
    const subRef = doc(db, "subscriptions", uid);
    const docSnap = await getDoc(subRef);
    return docSnap.exists() ? docSnap.data() : null;
  },

  async getPricingPlan(planId: string) {
    const planRef = doc(db, "pricing", planId);
    const docSnap = await getDoc(planRef);
    return docSnap.exists() ? docSnap.data() : null;
  },

  async createBackupMetadata(
    userId: string,
    metadata: Record<string, unknown>,
  ) {
    const backupsRef = collection(db, "backups");
    return await setDoc(doc(backupsRef), {
      ...metadata,
      userId,
      createdAt: new Date().toISOString(),
    } as DocumentData);
  },

  async getBackups(userId: string) {
    const backupsRef = collection(db, "backups");
    const q = query(backupsRef, where("userId", "==", userId));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  },
};
