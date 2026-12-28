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
  AIChatRecord,
  ImportDataset,
  AuditLog,
  Notification,
  PremiumCache,
  Report,
  RecurringTransaction,
  Loan,
  Debt,
  WorkDay,
} from "./types";
import { PricingCache } from "@/features/premium/types";
import { Habit, HabitCheckIn } from "@/features/habits/types";
import { LearningItem } from "@/features/learning/types";
import { LearningPlan } from "@/features/learning/types/plan";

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
  aiChats: Table<AIChatRecord, string>;
  syncQueue: Table<SyncQueueItem, string>;
  imports: Table<ImportDataset, string>;
  notifications: Table<Notification, string>;
  pricingCache: Table<PricingCache, string>;
  premiumCache: Table<PremiumCache, string>;
  habits: Table<Habit, string>;
  habitCheckIns: Table<HabitCheckIn, string>;
  reports: Table<Report, string>;
  recurringTransactions: Table<RecurringTransaction, string>;
  loans: Table<Loan, string>;
  debts: Table<Debt, string>;
  auditHistory: Table<AuditLog, string>;
  appCache: Table<unknown, string>;
  learningItems: Table<LearningItem, string>;
  learningPlans: Table<LearningPlan, string>;
  workDays: Table<WorkDay, string>;
}

/**
 * The schema as it was at Dexie version 9. Versions 4 to 9 keep declaring exactly this, so that
 * version 10 below is a real diff (new `loans` table, new indexes) that Dexie applies to existing devices.
 */
export const dbSchemaV9 = {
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

/** The schema as it was at Dexie version 10 (frozen: version 11 below is a real diff against it). */
export const dbSchemaV10 = {
  users: "id, email",
  events: "id, userEmail, category, startDate, normalizedTitle, eventKey",
  transactions:
    "id, userEmail, walletId, categoryId, transactionDate, amount, type, syncStatus, duplicateKey, context, loanId, createdAt, updatedAt",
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
    "id, userEmail, walletId, categoryId, frequency, nextDueDate, recurringKey, loanId, createdAt, updatedAt",
  loans: "id, userEmail, normalizedTitle, status, createdAt, updatedAt",
  auditHistory: "id, entityType, entityId, action, changeData, createdAt",
  appCache: "id, cacheKey, data, expiresAt",
  learningItems: "id, type, status, learningKey, deleted, context, *tags, userEmail",
};

/** The current schema (Dexie version 11). */
export const dbSchema = {
  users: "id, email",
  events: "id, userEmail, category, startDate, normalizedTitle, eventKey",
  transactions:
    "id, userEmail, walletId, categoryId, transactionDate, amount, type, syncStatus, duplicateKey, context, loanId, debtId, createdAt, updatedAt",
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
    "id, userEmail, walletId, categoryId, frequency, nextDueDate, recurringKey, loanId, createdAt, updatedAt",
  loans: "id, userEmail, normalizedTitle, status, createdAt, updatedAt",
  debts: "id, userEmail, normalizedPerson, direction, expenseId, debtKey, createdAt, updatedAt",
  auditHistory: "id, entityType, entityId, action, changeData, createdAt",
  appCache: "id, cacheKey, data, expiresAt",
  learningItems: "id, type, status, learningKey, deleted, context, *tags, userEmail",
};

/** Version 12 adds saved assistant conversations (device only, not synced). */
export const dbSchemaV12 = {
  ...dbSchema,
  aiChats: "id, userEmail, domain, updatedAt",
};

/** Version 13 adds learning plans (phases and steps live inside the plan record; synced through Drive). */
export const dbSchemaV13 = {
  ...dbSchemaV12,
  learningPlans: "id, userEmail, status, planKey, deleted, updatedAt",
};

/** Version 14 adds imported work history, one row per user per date (synced through Drive). */
export const dbSchemaV14 = {
  ...dbSchemaV13,
  workDays: "id, userEmail, date, updatedAt",
};
