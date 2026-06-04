import { SyncableEntity } from "@/src/db/base/syncable";
import { BackupData } from "./backup.worker";

export interface SyncConflict {
  entityType: string;
  entityId: string;
  local: SyncableEntity;
  remote: SyncableEntity;
  conflictField?: string;
}

export interface SyncResult {
  mergedData: BackupData;
  conflicts: SyncConflict[];
  summary: {
    inserted: number;
    updated: number;
    duplicatesRemoved: number;
    conflictsFound: number;
  };
}

export const syncWorker = {
  async mergeSync(
    localData: BackupData,
    remoteData: BackupData,
    lastSyncAt: number,
  ): Promise<SyncResult> {
    const conflicts: SyncConflict[] = [];
    const summary = {
      inserted: 0,
      updated: 0,
      duplicatesRemoved: 0,
      conflictsFound: 0,
    };

    const mergedData: BackupData = {
      goals: [],
      reviews: [],
      healthEntries: [],
      healthWorkouts: [],
      transactions: [],
      budgets: [],
      savingsGoals: [],
      events: [],
      notifications: [],
    };

    const businessKeys: Record<string, string> = {
      goals: "normalizedTitle",
      reviews: "reviewKey",
      healthEntries: "healthKey",
      healthWorkouts: "workoutKey",
      transactions: "duplicateKey",
      budgets: "id", // Budgets use ID as business key usually
      savingsGoals: "normalizedTitle",
      events: "eventKey",
      notifications: "notificationKey",
    };

    for (const entityType of Object.keys(mergedData) as Array<
      keyof BackupData
    >) {
      const localItems = localData[entityType] as SyncableEntity[];
      const remoteItems = remoteData[entityType] as SyncableEntity[];

      const localMap = new Map(localItems.map((i) => [i.id, i]));
      const finalMap = new Map<string, SyncableEntity>();

      const bKey = businessKeys[entityType];

      // 1. Process Remote Items first
      for (const remote of remoteItems) {
        const local = localMap.get(remote.id);

        if (local) {
          // ID Collision: Conflict Detection
          const localUpdated = new Date(local.updatedAt).getTime() > lastSyncAt;
          const remoteUpdated =
            new Date(remote.updatedAt).getTime() > lastSyncAt;

          if (localUpdated && remoteUpdated) {
            conflicts.push({
              entityType,
              entityId: remote.id,
              local,
              remote,
            });
            // Use remote as default for now, will be resolved by UI
            finalMap.set(remote.id, remote);
            summary.conflictsFound++;
          } else if (remoteUpdated) {
            finalMap.set(remote.id, remote);
            summary.updated++;
          } else {
            finalMap.set(remote.id, local);
          }
        } else {
          // New item from remote
          finalMap.set(remote.id, remote);
          summary.inserted++;
        }
      }

      // 2. Process remaining Local Items
      for (const local of localItems) {
        if (finalMap.has(local.id)) continue;

        // Check for business key duplicates among remote items
        const duplicateRemote = remoteItems.find(
          (r) => bKey && r[bKey] && r[bKey] === local[bKey],
        );

        if (duplicateRemote) {
          // Business key duplicate: LWW
          const remoteUpdated =
            new Date(duplicateRemote.updatedAt).getTime() > lastSyncAt;
          const localUpdated = new Date(local.updatedAt).getTime() > lastSyncAt;

          if (remoteUpdated && !localUpdated) {
            finalMap.set(duplicateRemote.id, duplicateRemote);
            summary.duplicatesRemoved++;
          } else {
            finalMap.set(local.id, local);
            summary.duplicatesRemoved++;
          }
        } else {
          finalMap.set(local.id, local);
        }
      }

      (mergedData[entityType] as SyncableEntity[]) = Array.from(
        finalMap.values(),
      );
    }

    return {
      mergedData,
      conflicts,
      summary,
    };
  },
};
