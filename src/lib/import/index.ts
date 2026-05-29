import { typedDb } from "@/db/dexie";
import { BackupPayload } from "../export";

export async function importAppData(payload: BackupPayload) {
  const { data } = payload;

  try {
    await typedDb.transaction(
      "rw",
      [
        typedDb.goals,
        typedDb.savingsGoals,
        typedDb.transactions,
        typedDb.budgets,
        typedDb.wallets,
        typedDb.events,
        typedDb.healthEntries,
        typedDb.healthWorkouts,
        typedDb.healthMedicines,
        typedDb.healthMedicineLogs,
        typedDb.reviews,
        typedDb.users,
        typedDb.categories,
      ],
      async () => {
        // Clear and import
        await typedDb.goals.clear();
        await typedDb.goals.bulkAdd(data.goals);

        await typedDb.savingsGoals.clear();
        await typedDb.savingsGoals.bulkAdd(data.savingsGoals);

        await typedDb.transactions.clear();
        await typedDb.transactions.bulkAdd(data.transactions);

        await typedDb.budgets.clear();
        await typedDb.budgets.bulkAdd(data.budgets);

        await typedDb.wallets.clear();
        await typedDb.wallets.bulkAdd(data.wallets);

        await typedDb.events.clear();
        await typedDb.events.bulkAdd(data.events);

        await typedDb.healthEntries.clear();
        await typedDb.healthEntries.bulkAdd(data.healthEntries);

        await typedDb.healthWorkouts.clear();
        await typedDb.healthWorkouts.bulkAdd(data.healthWorkouts);

        await typedDb.healthMedicines.clear();
        await typedDb.healthMedicines.bulkAdd(data.healthMedicines);

        await typedDb.healthMedicineLogs.clear();
        await typedDb.healthMedicineLogs.bulkAdd(data.healthMedicineLogs);

        await typedDb.reviews.clear();
        await typedDb.reviews.bulkAdd(data.performance);

        await typedDb.users.clear();
        await typedDb.users.bulkAdd(data.users);

        await typedDb.categories.clear();
        await typedDb.categories.bulkAdd(data.categories);
      },
    );

    return { success: true };
  } catch (error) {
    console.error("Import failed:", error);
    return { success: false, error };
  }
}
