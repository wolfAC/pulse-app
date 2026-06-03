import { typedDb } from "@/db/dexie";
import { BackupFile } from "./backup.worker";

export const importWorker = {
  async restoreBackup(backup: BackupFile): Promise<{ success: boolean; count: number }> {
    const { data } = backup;
    let totalImported = 0;

    try {
      await typedDb.transaction("rw", [
        typedDb.goals,
        typedDb.reviews,
        typedDb.healthEntries,
        typedDb.healthWorkouts,
        typedDb.transactions,
        typedDb.budgets,
        typedDb.savingsGoals,
        typedDb.events,
        typedDb.notifications,
      ], async () => {
        // Clear existing data first for a clean restore
        await typedDb.goals.clear();
        await typedDb.reviews.clear();
        await typedDb.healthEntries.clear();
        await typedDb.healthWorkouts.clear();
        await typedDb.transactions.clear();
        await typedDb.budgets.clear();
        await typedDb.savingsGoals.clear();
        await typedDb.events.clear();
        await typedDb.notifications.clear();

        // Bulk add restored data
        await typedDb.goals.bulkAdd(data.goals);
        await typedDb.reviews.bulkAdd(data.reviews);
        await typedDb.healthEntries.bulkAdd(data.healthEntries);
        await typedDb.healthWorkouts.bulkAdd(data.healthWorkouts);
        await typedDb.transactions.bulkAdd(data.transactions);
        await typedDb.budgets.bulkAdd(data.budgets);
        await typedDb.savingsGoals.bulkAdd(data.savingsGoals);
        await typedDb.events.bulkAdd(data.events);
        await typedDb.notifications.bulkAdd(data.notifications);

        totalImported = Object.values(data).reduce((acc, curr) => acc + (curr as unknown[]).length, 0);
      });

      return { success: true, count: totalImported };
    } catch (error) {
      console.error("Restore backup failed:", error);
      throw error;
    }
  }
};
