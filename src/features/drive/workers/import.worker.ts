import { typedDb } from "@/db/dexie";
import { BackupFile } from "./backup.worker";
import { SYNCABLE_TABLES } from "./syncable-tables";

export const importWorker = {
  async restoreBackup(backup: BackupFile): Promise<{ success: boolean; count: number }> {
    const { data } = backup;
    let totalImported = 0;

    try {
      await typedDb.transaction(
        "rw",
        SYNCABLE_TABLES.map(({ table }) => table()),
        async () => {
          // Clear existing data first for a clean restore
          for (const { table } of SYNCABLE_TABLES) {
            await table().clear();
          }

          // Bulk add restored data (older backups may predate a given table)
          for (const { key, table } of SYNCABLE_TABLES) {
            const rows = data[key] ?? [];
            if (rows.length > 0) await table().bulkAdd(rows);
            totalImported += rows.length;
          }
        },
      );

      return { success: true, count: totalImported };
    } catch (error) {
      console.error("Restore backup failed:", error);
      throw error;
    }
  }
};
