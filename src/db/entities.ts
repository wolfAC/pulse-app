/**
 * Canonical Business Entity Types
 * These are the single sources of truth for data models across the app.
 * All IDs must be strings (UUIDs) for sync-ready, offline-first architecture.
 */

import { Milestone, Task } from "@/features/goals/types";
import { SyncableEntity } from "./base/syncable";

export type TransactionType = "income" | "expense";

export interface Transaction extends SyncableEntity {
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
  context?: "work" | "personal";
  /** Set when this transaction was posted from a recurring payment. */
  recurringId?: string;
  /** Set when this transaction is an instalment of a loan (counts towards "paid so far"). */
  loanId?: string;
  /** Set when this transaction settles money owed to or by a person (a friend paying back, or you repaying one). */
  debtId?: string;
}

export interface Wallet {
  id: string;
  userEmail: string;
  name: string;
  currency: string;
  balance: number;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
  deletedAt?: number;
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

export interface Budget extends SyncableEntity {
  userEmail: string;
  categoryId?: string;
  category: string;
  limit: number;
  month: string; // YYYY-MM
  walletId?: string;
  context?: "work" | "personal";
}

export interface SavingsGoal extends SyncableEntity {
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  icon?: string;
  currency?: string;
}

export interface Goal extends SyncableEntity {
  userEmail: string;
  title: string;
  normalizedTitle?: string;
  description: string;
  priority: "low" | "medium" | "high";
  status: "active" | "completed" | "abandoned";
  progress: number;
  dueDate?: string;
  milestones?: Milestone[];
  tasks?: Task[];
  context?: "work" | "personal";
}
