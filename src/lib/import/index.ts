import { Table } from "dexie";
import { z } from "zod";
import { typedDb } from "@/db/dexie";
import { BackupPayload } from "../export";
import {
  goalSchema,
  savingsGoalSchema,
  transactionSchema,
  budgetSchema,
  eventSchema,
  healthEntrySchema,
  workoutSchema,
  medicineSchema,
  medicineLogSchema,
  reviewSchema,
  categorySchema,
} from "../validation/schemas";

interface ImportSummary {
  imported: number;
  skipped: number;
  failed: number;
}

async function validateAndAdd<T, S>(
  table: Table<T, string>,
  data: unknown[],
  schema: z.ZodSchema<S>,
  entityName: string,
): Promise<ImportSummary> {
  let imported = 0;
  const skipped = 0;
  let failed = 0;

  for (const item of data) {
    const result = schema.safeParse(item);
    if (!result.success) {
      console.error(
        `[Import] Validation failed for ${entityName}:`,
        result.error,
      );
      failed++;
      continue;
    }

    try {
      // The schemas cover the editable fields only, and zod strips unknown keys — keep the
      // record's identity/sync fields (id, userEmail, deleted, syncVersion, ...) from the source.
      await table.put({ ...(item as object), ...(result.data as object) } as unknown as T);
      imported++;
    } catch (e) {
      console.error(`[Import] Error adding ${entityName}:`, e);
      failed++;
    }
  }

  return { imported, skipped, failed };
}

export async function importAppData(payload: BackupPayload) {
  const { data } = payload;
  const summary: Record<string, ImportSummary> = {};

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
        typedDb.recurringTransactions,
        typedDb.loans,
        typedDb.debts,
        typedDb.workDays,
      ],
      async () => {
        // If this is a full restore, we clear everything first.
        // If it's a merge import, we would skip clear().
        // Given the original code had .clear(), we keep it for now.

        await typedDb.goals.clear();
        summary.goals = await validateAndAdd(
          typedDb.goals,
          data.goals,
          goalSchema,
          "Goal",
        );

        await typedDb.savingsGoals.clear();
        summary.savingsGoals = await validateAndAdd(
          typedDb.savingsGoals,
          data.savingsGoals,
          savingsGoalSchema,
          "SavingsGoal",
        );

        await typedDb.transactions.clear();
        summary.transactions = await validateAndAdd(
          typedDb.transactions,
          data.transactions,
          transactionSchema,
          "Transaction",
        );

        await typedDb.budgets.clear();
        summary.budgets = await validateAndAdd(
          typedDb.budgets,
          data.budgets,
          budgetSchema,
          "Budget",
        );

        await typedDb.wallets.clear();
        // Wallet doesn't have a schema yet, we'll just add
        await typedDb.wallets.bulkAdd(data.wallets);
        summary.wallets = {
          imported: data.wallets.length,
          skipped: 0,
          failed: 0,
        };

        await typedDb.events.clear();
        summary.events = await validateAndAdd(
          typedDb.events,
          data.events,
          eventSchema,
          "Event",
        );

        await typedDb.healthEntries.clear();
        summary.healthEntries = await validateAndAdd(
          typedDb.healthEntries,
          data.healthEntries,
          healthEntrySchema,
          "HealthEntry",
        );

        await typedDb.healthWorkouts.clear();
        summary.healthWorkouts = await validateAndAdd(
          typedDb.healthWorkouts,
          data.healthWorkouts,
          workoutSchema,
          "Workout",
        );

        await typedDb.healthMedicines.clear();
        summary.healthMedicines = await validateAndAdd(
          typedDb.healthMedicines,
          data.healthMedicines,
          medicineSchema,
          "Medicine",
        );

        await typedDb.healthMedicineLogs.clear();
        summary.healthMedicineLogs = await validateAndAdd(
          typedDb.healthMedicineLogs,
          data.healthMedicineLogs,
          medicineLogSchema,
          "MedicineLog",
        );

        await typedDb.reviews.clear();
        summary.reviews = await validateAndAdd(
          typedDb.reviews,
          data.performance,
          reviewSchema,
          "Review",
        );

        await typedDb.users.clear();
        await typedDb.users.bulkAdd(data.users);
        summary.users = { imported: data.users.length, skipped: 0, failed: 0 };

        await typedDb.categories.clear();
        summary.categories = await validateAndAdd(
          typedDb.categories,
          data.categories,
          categorySchema,
          "Category",
        );

        // Recurring payments and loans arrived after the first backup format: an older file doesn't
        // have them, and then what is on the device is left alone rather than wiped.
        if (Array.isArray(data.recurringTransactions)) {
          await typedDb.recurringTransactions.clear();
          const rows = data.recurringTransactions.filter((r) => r && typeof r.id === "string");
          await typedDb.recurringTransactions.bulkPut(rows);
          summary.recurringTransactions = { imported: rows.length, skipped: 0, failed: data.recurringTransactions.length - rows.length };
        }
        if (Array.isArray(data.loans)) {
          await typedDb.loans.clear();
          const rows = data.loans.filter((l) => l && typeof l.id === "string");
          await typedDb.loans.bulkPut(rows);
          summary.loans = { imported: rows.length, skipped: 0, failed: data.loans.length - rows.length };
        }
        if (Array.isArray(data.debts)) {
          await typedDb.debts.clear();
          const rows = data.debts.filter((d) => d && typeof d.id === "string");
          await typedDb.debts.bulkPut(rows);
          summary.debts = { imported: rows.length, skipped: 0, failed: data.debts.length - rows.length };
        }
        if (Array.isArray(data.workDays)) {
          await typedDb.workDays.clear();
          const rows = data.workDays.filter((d) => d && typeof d.id === "string");
          await typedDb.workDays.bulkPut(rows);
          summary.workDays = { imported: rows.length, skipped: 0, failed: data.workDays.length - rows.length };
        }
      },
    );

    return { success: true, summary };
  } catch (error) {
    console.error("Import failed:", error);
    return { success: false, error };
  }
}
