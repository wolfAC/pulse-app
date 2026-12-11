import Dexie, { Table } from "dexie";
import {
  User,
  Event,
  Transaction,
  Wallet,
  Budget,
  Goal,
  SavingsGoal,
  Category,
  Review,
  HealthEntry,
  HealthWorkout,
  HealthMedicine,
  HealthMedicineLog,
  SyncQueueItem,
  AnalyticsCache,
  AIInsight,
  AIMemoryEntry,
  ImportDataset,
  AuditLog,
  Notification,
  PremiumCache,
  Report,
  RecurringTransaction,
} from "./types";
import { PricingCache } from "@/features/premium/types";
import { Habit, HabitCheckIn } from "@/features/habits/types";
import { LearningItem } from "@/features/learning/types";

/**
 * Dexie Database Tables Definition
 * Using the Table interface for full type safety.
 */
export interface PulseDatabase extends Dexie {
  users: Table<User, string>;
  events: Table<Event, string>;
  transactions: Table<Transaction, string>;
  wallets: Table<Wallet, string>;
  budgets: Table<Budget, string>;
  savingsGoals: Table<SavingsGoal, string>;
  goals: Table<Goal, string>;
  categories: Table<Category, string>;
  reviews: Table<Review, string>;
  healthEntries: Table<HealthEntry, string>;
  healthWorkouts: Table<HealthWorkout, string>;
  healthMedicines: Table<HealthMedicine, string>;
  healthMedicineLogs: Table<HealthMedicineLog, string>;
  analyticsCache: Table<AnalyticsCache, string>;
  aiInsightsCache: Table<AIInsight, string>;
  aiMemory: Table<AIMemoryEntry, string>;
  syncQueue: Table<SyncQueueItem, string>;
  imports: Table<ImportDataset, string>;
  notifications: Table<Notification, string>;
  pricingCache: Table<PricingCache, string>;
  premiumCache: Table<PremiumCache, string>;
  habits: Table<Habit, string>;
  habitCheckIns: Table<HabitCheckIn, string>;
  reports: Table<Report, string>;
  recurringTransactions: Table<RecurringTransaction, string>;
  auditHistory: Table<AuditLog, string>;
  appCache: Table<unknown, string>;
  learningItems: Table<LearningItem, string>;
}

export const dbSchema = {
  users: "id, email",
  events: "id, userEmail, category, startDate, normalizedTitle, eventKey",
  transactions:
    "id, userEmail, walletId, categoryId, transactionDate, amount, type, syncStatus, duplicateKey, context, createdAt, updatedAt",
  wallets: "id, name, currency, balance, createdAt, updatedAt, userEmail",
  budgets:
    "id, userEmail, categoryId, limit, month, walletId, context, createdAt, updatedAt",
  savingsGoals:
    "id, userEmail, title, normalizedTitle, targetAmount, currentAmount, deadline, createdAt, updatedAt",
  goals: "id, userEmail, title, normalizedTitle, status, context, createdAt, updatedAt",
  reviews: "id, userEmail, period, reviewKey, overallScore, context, createdAt",
  healthEntries: "id, userEmail, type, healthKey, value, createdAt",
  healthWorkouts: "id, userEmail, type, workoutKey, name, createdAt",
  healthMedicines: "id, userEmail, name, createdAt",
  healthMedicineLogs: "id, userEmail, medicineId, scheduledDate, takenAt",
  categories: "id, name, normalizedName, type, icon, color, parentId, userEmail",
  analyticsCache: "id, userEmail, period, data, windowStart, windowEnd, createdAt",
  aiInsightsCache: "id, insightType, content, severity, category, createdAt, userEmail",
  aiMemory: "id, userEmail, kind, memoryKey, updatedAt",
  syncQueue: "id, type, payload, retryCount, createdAt, syncStatus",
  imports: "id, source, fileName, parsedData, status, createdAt",
  notifications: "id, userEmail, read, createdAt, category, normalizedTitle",
  pricingCache: "id",
  premiumCache: "id",
  habits: "id, habitKey, isArchived, deleted, context, userEmail",
  habitCheckIns: "id, habitId, date, &[habitId+date], userEmail",
  reports: "id, reportType, period, content, createdAt",
  recurringTransactions:
    "id, walletId, categoryId, amount, frequency, nextDueDate, createdAt",
  auditHistory: "id, entityType, entityId, action, changeData, createdAt",
  appCache: "id, cacheKey, data, expiresAt",
  learningItems: "id, type, status, learningKey, deleted, context, *tags, userEmail",
};
