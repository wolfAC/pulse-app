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
} from "firebase/firestore";

export const firestoreUtils = {
  async setUserProfile(uid: string, data: any, retries = 3) {
    const userRef = doc(db, "users", uid);
    for (let i = 0; i < retries; i++) {
      try {
        return await setDoc(userRef, data, { merge: true });
      } catch (error: any) {
        if (i === retries - 1) throw error;
        if (error.message?.includes("offline") || error.code === "unavailable") {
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
      } catch (error: any) {
        if (i === retries - 1) throw error;
        if (error.message?.includes("offline") || error.code === "unavailable") {
          await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
          continue;
        }
        throw error;
      }
    }
    return null;
  },

  async updateProfile(uid: string, updates: any) {
    const userRef = doc(db, "users", uid);
    return await updateDoc(userRef, updates);
  },

  async setSubscription(uid: string, subData: any) {
    const subRef = doc(db, "subscriptions", uid);
    return await setDoc(subRef, {
      ...subData,
      userId: uid,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
  },

  async getSubscription(uid: string) {
    const subRef = doc(db, "subscriptions", uid);
    const docSnap = await getDoc(subRef);
    return docSnap.exists() ? docSnap.data() : null;
  },

  async createBackupMetadata(userId: string, metadata: any) {
    const backupsRef = collection(db, "backups");
    return await setDoc(doc(backupsRef), {
      ...metadata,
      userId,
      createdAt: new Date().toISOString(),
    });
  },

  async getBackups(userId: string) {
    const backupsRef = collection(db, "backups");
    const q = query(backupsRef, where("userId", "==", userId));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }
};
