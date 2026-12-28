import { typedDb } from "@/db/dexie";
import {
  Budget,
  Category,
  Goal,
  SavingsGoal,
  Transaction,
  Wallet,
  User,
  Event,
  Review,
  HealthEntry,
  HealthWorkout,
  HealthMedicine,
  HealthMedicineLog,
  Loan,
  RecurringTransaction,
  Debt,
  WorkDay,
} from "@/db/types";

export interface BackupPayload {
  version: string;
  exportedAt: number;
  data: {
    goals: Goal[];
    savingsGoals: SavingsGoal[];
    transactions: Transaction[];
    budgets: Budget[];
    wallets: Wallet[];
    events: Event[];
    healthEntries: HealthEntry[];
    healthWorkouts: HealthWorkout[];
    healthMedicines: HealthMedicine[];
    healthMedicineLogs: HealthMedicineLog[];
    performance: Review[];
    users: User[];
    categories: Category[];
    /** Added after 1.0.0; older backups don't have these. */
    recurringTransactions?: RecurringTransaction[];
    loans?: Loan[];
    debts?: Debt[];
    workDays?: WorkDay[];
  };
}

export async function exportAppData(): Promise<BackupPayload> {
  const [
    goals,
    savingsGoals,
    transactions,
    budgets,
    wallets,
    events,
    healthEntries,
    healthWorkouts,
    healthMedicines,
    healthMedicineLogs,
    performance,
    users,
    categories,
    recurringTransactions,
    loans,
    debts,
    workDays,
  ] = await Promise.all([
    typedDb.goals.toArray(),
    typedDb.savingsGoals.toArray(),
    typedDb.transactions.toArray(),
    typedDb.budgets.toArray(),
    typedDb.wallets.toArray(),
    typedDb.events.toArray(),
    typedDb.healthEntries.toArray(),
    typedDb.healthWorkouts.toArray(),
    typedDb.healthMedicines.toArray(),
    typedDb.healthMedicineLogs.toArray(),
    typedDb.reviews.toArray(),
    typedDb.users.toArray(),
    typedDb.categories.toArray(),
    typedDb.recurringTransactions.toArray(),
    typedDb.loans.toArray(),
    typedDb.debts.toArray(),
    typedDb.workDays.toArray(),
  ]);

  return {
    version: "1.0.0",
    exportedAt: Date.now(),
    data: {
      goals,
      savingsGoals,
      transactions,
      budgets,
      wallets,
      events,
      healthEntries,
      healthWorkouts,
      healthMedicines,
      healthMedicineLogs,
      performance,
      users,
      categories,
      recurringTransactions,
      loans,
      debts,
      workDays,
    },
  };
}
