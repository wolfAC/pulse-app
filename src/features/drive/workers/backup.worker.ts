import { SyncableEntity } from "@/src/db/base/syncable";
import { SYNCABLE_TABLES } from "./syncable-tables";

export type BackupData = Record<string, SyncableEntity[]>;

export interface BackupFile {
  version: string;
  exportedAt: number;
  metadata: {
    deviceId: string;
    appVersion: string;
    lastSyncAt: number;
  };
  data: BackupData;
}

export const backupWorker = {
  async createBackup(
    deviceId: string,
    lastSyncAt: number,
  ): Promise<BackupFile> {
    const appVersion = "1.0.0"; // Should be pulled from package.json or env

    const data: BackupData = {};
    for (const { key, table } of SYNCABLE_TABLES) {
      data[key] = await table().toArray();
    }

    return {
      version: "1.0",
      exportedAt: Date.now(),
      metadata: {
        deviceId,
        appVersion,
        lastSyncAt,
      },
      data,
    };
  },
};
