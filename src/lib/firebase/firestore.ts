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
  async setUserProfile(uid: string, data: any) {
    const userRef = doc(db, "users", uid);
    return await setDoc(userRef, data, { merge: true });
  },

  async getUserProfile(uid: string) {
    const userRef = doc(db, "users", uid);
    const docSnap = await getDoc(userRef);
    return docSnap.exists() ? docSnap.data() : null;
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
