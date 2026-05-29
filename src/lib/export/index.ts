import { typedDb } from "@/db/dexie";
import {
  Budget,
  Category,
  HabitGoal,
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
} from "@/db/types";

export interface BackupPayload {
  version: string;
  exportedAt: string;
  data: {
    goals: HabitGoal[];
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
  ]);

  return {
    version: "1.0.0",
    exportedAt: new Date().toISOString(),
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
    },
  };
}
