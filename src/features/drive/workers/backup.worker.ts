import { typedDb } from "@/db/dexie";
import {
  SyncableEntity,
  HabitGoal,
  Review,
  HealthEntry,
  HealthWorkout,
  Transaction,
  Budget,
  SavingsGoal,
  Event,
  Notification
} from "@/db/types";

export interface BackupData {
  goals: HabitGoal[];
  reviews: Review[];
  healthEntries: HealthEntry[];
  healthWorkouts: HealthWorkout[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  events: Event[];
  notifications: Notification[];
}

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
  async createBackup(deviceId: string, lastSyncAt: number): Promise<BackupFile> {
    const appVersion = "1.0.0"; // Should be pulled from package.json or env

    const data: BackupData = {
      goals: await typedDb.goals.toArray(),
      reviews: await typedDb.reviews.toArray(),
      healthEntries: await typedDb.healthEntries.toArray(),
      healthWorkouts: await typedDb.healthWorkouts.toArray(),
      transactions: await typedDb.transactions.toArray(),
      budgets: await typedDb.budgets.toArray(),
      savingsGoals: await typedDb.savingsGoals.toArray(),
      events: await typedDb.events.toArray(),
      notifications: await typedDb.notifications.toArray(),
    };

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
  }
};
