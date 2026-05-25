import { SyncQueueItem } from "@/db/types";
import { typedDb } from "../db/dexie";

/**
 * Sync Repository
 */
export const syncRepo = {
  async queueAction(type: string, payload: unknown): Promise<string> {
    const id = crypto.randomUUID();
    return await typedDb.syncQueue.add({
      id,
      type,
      payload,
      retryCount: 0,
      createdAt: new Date().toISOString(),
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
