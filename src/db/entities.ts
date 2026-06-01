/**
 * Canonical Business Entity Types
 * These are the single sources of truth for data models across the app.
 * All IDs must be strings (UUIDs) for sync-ready, offline-first architecture.
 */

import { Milestone, Task } from "@/features/goals/types";

export type TransactionType = "income" | "expense";

export interface Transaction {
  id: string;
  userEmail: string;
  walletId?: string;
  categoryId?: string;
  category: string; // Human readable category for search/display
  currency?: string;
  transactionDate: string; // ISO Date
  amount: number;
  type: TransactionType;
  note?: string;
  counterParty?: string;
  account?: string;
  bankName?: string;
  tags?: string[];
  source?: "manual" | "import";
  syncStatus: "pending" | "synced" | "failed";
  duplicateKey?: string;
  createdAt: string; // ISO Date
  updatedAt: string; // ISO Date
}

export interface Wallet {
  id: string;
  userEmail: string;
  name: string;
  currency: string;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  userEmail: string;
  name: string;
  normalizedName?: string;
  type: TransactionType;
  icon: string;
  color: string;
  parentId?: string;
}

export interface Budget {
  id: string;
  userEmail: string;
  categoryId?: string;
  category: string;
  limit: number;
  month: string; // YYYY-MM
  walletId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  icon?: string;
  currency?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HabitGoal {
  id: string;
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  description: string;
  priority: "low" | "medium" | "high";
  status: "active" | "completed";
  progress: number;
  dueDate?: string;
  milestones?: Milestone[];
  tasks?: Task[];
  type?: "goal" | "habit";
  completedDates?: string[];
  createdAt: string;
  updatedAt: string;
}
