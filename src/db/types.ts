/**
 * Database Entity Types
 * These interfaces define the structure of data stored in Dexie/IndexedDB.
 */

import { HealthMetricType, WorkoutType } from "@/features/health/types";
import {
  Budget,
  Category,
  Goal,
  SavingsGoal,
  Transaction,
  Wallet,
} from "./entities";
import { SyncableEntity } from "./base/syncable";

export interface Notification extends SyncableEntity {
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  message: string;
  type: "reminder" | "insight" | "warning" | "achievement" | "system";
  category: "goals" | "finance" | "health" | "productivity" | "events" | "general" | "performance" | "habits" | "learning";
  read: boolean;
  priority: "low" | "medium" | "high";
  scheduledFor?: string;
  sourceId?: string;
  actionUrl?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  pin: string;
  avatar?: string;
  createdAt: number;
  updatedAt: number;
  selectedGoals?: string[];
  selectedCurrency?: string;
  monthlyIncome?: string;
  selectedBudgetCats?: string[];
  monthlySavingsGoal?: string;
}

export interface Event extends SyncableEntity {
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  eventKey?: string;
  description: string;
  category: string;
  startDate: string;
  endDate?: string;
  tags: string[];
  impactLevel: number;
}

export type { Budget, Category, Goal, SavingsGoal, Transaction, Wallet };

export interface Review extends SyncableEntity {
  userEmail: string;
  period: "daily" | "weekly" | "monthly";
  reviewKey?: string;
  overallScore: number;
  context?: "work" | "personal";
  metrics: {
    productivity?: number;
    quality?: number;
    communication?: number;
    learning?: number;
    wellbeing?: number;
    creativity?: number;
    relationships?: number;
    fitness?: number;
  };
  highlights: string[];
  blockers: string[];
  improvements: string[];
  notes?: string;
}

export interface HealthEntry extends SyncableEntity {
  userEmail: string;
  type: HealthMetricType;
  healthKey?: string;
  value: number;
  unit: string;
  notes?: string;
}

export interface HealthWorkout extends SyncableEntity {
  userEmail: string;
  type: WorkoutType;
  name: string;
  workoutKey?: string;
  duration: number;
  caloriesBurned: number;
  distance?: number;
  notes?: string;
}

export interface HealthMedicine extends SyncableEntity {
  userEmail: string;
  name: string;
  dose: string;
  unit: string;
  frequency: "daily" | "twice_daily" | "weekly";
  notes?: string;
  syncStatus?: string;
}

export interface HealthMedicineLog extends SyncableEntity {
  id: string;
  userEmail: string;
  medicineId: string;
  takenAt: number;
  notes?: string;
  scheduledDate: string;
}

export interface SyncQueueItem {
  id: string;
  type: string;
  payload: unknown; // Use a more specific type if possible, but sync payloads vary
  retryCount: number;
  createdAt: number;
  syncStatus: "pending" | "synced" | "failed";
}

export interface AnalyticsCache {
  id: string;
  period: "daily" | "weekly" | "monthly" | "yearly";
  data: unknown;
  windowStart: number;
  windowEnd: number;
  createdAt: number;
  userEmail: string;
}

export interface AIInsight {
  id: string;
  userEmail: string;
  insightType: string;
  content: string;
  severity: "low" | "medium" | "high";
  category: "finance" | "health" | "performance" | "goals" | "habits" | "learning";
  createdAt: number;
}

/**
 * What a remembered entry means. `category_rule` (merchant -> category), `alias`, `default`, `style`
 * and `fact` are the rules a person teaches the assistant; `preference` and `note` are older kinds
 * that are still shown and synced.
 */
export type AIMemoryKind = "category_rule" | "alias" | "default" | "style" | "fact" | "preference" | "note";

/** Something the on-device assistant remembers about the user. Synced like other user data. */
export interface AIMemoryEntry extends SyncableEntity {
  userEmail: string;
  kind: AIMemoryKind;
  /** Normalised lookup key, e.g. a merchant name for a category rule or "tone" for a preference. */
  subject: string;
  /** `${userEmail}|${kind}|${subject}`; unique per user and used to de-duplicate across devices. */
  memoryKey: string;
  /** The remembered value: a category name, a preference value or note text. */
  content: string;
  /** Epoch ms after which the entry is ignored. */
  expiresAt?: number;
}

export interface UserPreference {
  theme: "light" | "dark" | "system";
  locale: string;
  currency: string;
  sidebarCollapsed: boolean;
  onboardingCompleted: boolean;
  lastSelectedWalletId: string | null;
}

export interface ImportDataset {
  id: string;
  source: string;
  fileName: string;
  parsedData: unknown;
  status: "pending" | "completed" | "failed";
  createdAt: number;
}

export interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  changeData: unknown;
  createdAt: number;
}

export interface PremiumCache {
  id: string;
  isPremium: boolean;
  planId: string | null;
  purchasedAt: number | null;
  lastCheckedAt: number;
}

export interface Report {
  id: string;
  reportType: string;
  period: string;
  content: unknown;
  createdAt: number;
  userEmail?: string;
}

export type RecurrenceFrequency = "daily" | "weekly" | "biweekly" | "monthly" | "yearly";

export interface RecurringTransaction {
  id: string;
  userEmail: string;
  walletId?: string;
  categoryId?: string;
  amount: number;
  type: "income" | "expense";
  note?: string;
  frequency: RecurrenceFrequency;
  nextDueDate: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}
