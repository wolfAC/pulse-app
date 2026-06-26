import { SyncQueueItem } from "@/db/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";
import { db } from "@/lib/firebase/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { store } from "@/store";
import { setDeviceId } from "@/store/slices/app";

export interface SyncState {
  lastSyncAt: number;
  deviceId: string;
  appVersion: string;
}

/**
 * Sync Repository
 */
export const syncRepo = {
  async getSyncState(uid: string): Promise<SyncState | null> {
    try {
      const docRef = doc(db, "users", uid, "settings", "sync");
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) return null;
      return docSnap.data() as SyncState;
    } catch {
      return null;
    }
  },

  async updateSyncState(uid: string, state: Partial<SyncState>) {
    const docRef = doc(db, "users", uid, "settings", "sync");
    // Fire-and-forget: Firestore write is best-effort. Awaiting setDoc() can
    // hang when the Write channel is unavailable (offline / CI), blocking the
    // caller's success path. Errors are caught and logged here instead.
    setDoc(docRef, {
      ...state,
      updatedAt: Date.now(),
    }, { merge: true }).catch((error) => {
      console.warn("Failed to persist sync state to Firestore:", error);
    });
  },

  async getDeviceId(): Promise<string> {
    let deviceId = store.getState().app.deviceId;
    if (!deviceId) {
      deviceId = generateId();
      store.dispatch(setDeviceId(deviceId));
    }
    return deviceId;
  },

  async queueAction(type: string, payload: unknown): Promise<string> {
    const id = generateId();
    return await typedDb.syncQueue.add({
      id,
      type,
      payload,
      retryCount: 0,
      createdAt: Date.now(),
      syncStatus: "pending",
    });
  },

  async getPendingActions(): Promise<SyncQueueItem[]> {
    return await typedDb.syncQueue
      .where("syncStatus")
      .equals("pending")
      .toArray();
  },

  async markAsSynced(id: string): Promise<boolean> {
    const updated = await typedDb.syncQueue.update(id, {
      syncStatus: "synced",
    });
    return updated > 0;
  },

  async markAsFailed(id: string): Promise<boolean> {
    const action = await typedDb.syncQueue.get(id);
    if (!action) return false;
    const updated = await typedDb.syncQueue.update(id, {
      syncStatus: "failed",
      retryCount: action.retryCount + 1,
    });
    return updated > 0;
  },

  async clearSynced(): Promise<boolean> {
    const deleted = await typedDb.syncQueue
      .where("syncStatus")
      .equals("synced")
      .delete();
    return deleted > 0;
  },
};
