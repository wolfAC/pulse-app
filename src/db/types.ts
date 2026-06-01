/**
 * Database Entity Types
 * These interfaces define the structure of data stored in Dexie/IndexedDB.
 */

import { HealthMetricType, WorkoutType } from "@/features/health/types";
import {
  Budget,
  Category,
  HabitGoal,
  SavingsGoal,
  Transaction,
  Wallet,
} from "./entities";

export interface Notification {
  id: string;
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  message: string;
  type: "reminder" | "insight" | "warning" | "achievement" | "system";
  category: "goals" | "finance" | "health" | "productivity" | "events" | "general";
  read: boolean;
  priority: "low" | "medium" | "high";
  createdAt: string;
  scheduledFor?: string;
  sourceId?: string;
  actionUrl?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  pin: string;
  createdAt: string;
  updatedAt: string;
  selectedGoals?: string[];
}

export interface Event {
  id: string;
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  description: string;
  category: string;
  startDate: string;
  endDate?: string;
  tags: string[];
  impactLevel: number;
  createdAt: string;
  updatedAt: string;
}

export type { Budget, Category, HabitGoal, SavingsGoal, Transaction, Wallet };

export interface Review {
  id: string;
  userEmail: string;
  period: "daily" | "weekly" | "monthly";
  reviewKey?: string;
  overallScore: number;
  metrics: {
    productivity: number;
    quality: number;
    communication: number;
    learning: number;
  };
  highlights: string[];
  blockers: string[];
  improvements: string[];
  notes?: string;
  createdAt: string;
}

export interface HealthEntry {
  id: string;
  userEmail: string;
  type: HealthMetricType;
  healthKey?: string;
  value: number;
  unit: string;
  notes?: string;
  createdAt: string;
}

export interface HealthWorkout {
  id: string;
  userEmail: string;
  type: WorkoutType;
  name: string;
  workoutKey?: string;
  duration: number;
  caloriesBurned: number;
  distance?: number;
  notes?: string;
  createdAt: string;
}

export interface HealthMedicine {
  id: string;
  userEmail: string;
  name: string;
  dose: string;
  unit: string;
  frequency: "daily" | "twice_daily" | "weekly";
  notes?: string;
  createdAt: string;
}

export interface HealthMedicineLog {
  id: string;
  userEmail: string;
  medicineId: string;
  takenAt: string;
  notes?: string;
  scheduledDate: string;
}

export interface SyncQueueItem {
  id: string;
  type: string;
  payload: unknown; // Use a more specific type if possible, but sync payloads vary
  retryCount: number;
  createdAt: string;
  syncStatus: "pending" | "synced" | "failed";
}

export interface AnalyticsCache {
  id: string;
  period: string;
  data: unknown;
  createdAt: string;
}

export interface AIInsight {
  id: string;
  insightType: string;
  content: string;
  createdAt: string;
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
  createdAt: string;
}

export interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  changeData: unknown;
  createdAt: string;
}

export interface PremiumCache {
  id: string;
  planId: string | null;
  purchasedAt: number | null;
  lastCheckedAt: number;
}
