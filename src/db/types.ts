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
  startTime?: string;
  reminders?: { offsetMin: number; note?: string }[];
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

/** One message of a saved assistant conversation. Extra fields (cards, source, timings) ride along as data. */
export interface StoredChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  [field: string]: unknown;
}

/** A saved assistant conversation. Kept on this device only: it is never synced or exported. */
export interface AIChatRecord {
  id: string;
  userEmail: string;
  /** The assistant tab it belongs to (finance, health, performance). */
  domain: string;
  title: string;
  messages: StoredChatMessage[];
  createdAt: number;
  updatedAt: number;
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

/** A payment that repeats (an EMI, rent, a subscription). It never posts by itself: the user confirms each due date. */
export interface RecurringTransaction extends SyncableEntity {
  userEmail: string;
  title: string;
  walletId?: string;
  categoryId?: string;
  category: string;
  counterParty?: string;
  amount: number;
  type: "income" | "expense";
  note?: string;
  context?: "work" | "personal";
  frequency: RecurrenceFrequency;
  /** Day of the month the payment belongs on (monthly/yearly), so a 31st survives short months. */
  anchorDay: number;
  /** Next due date, YYYY-MM-DD (local). */
  nextDueDate: string;
  /** Last due date, YYYY-MM-DD; the item deactivates after it. */
  endDate?: string;
  isActive: boolean;
  /** The due date last posted or skipped. */
  lastPostedFor?: string;
  loanId?: string;
  /** Normalised title + amount + frequency; the Drive-sync business key. */
  recurringKey: string;
}

export type LoanRateType = "reducing" | "flat";

export interface Loan extends SyncableEntity {
  userEmail: string;
  title: string;
  normalizedTitle: string;
  lender?: string;
  principal: number;
  annualRatePct: number;
  rateType: LoanRateType;
  tenureMonths: number;
  emiAmount: number;
  totalPayable: number;
  totalInterest: number;
  /** YYYY-MM-DD (local) */
  firstEmiDate: string;
  status: "active" | "closed";
  recurringId?: string;
  context?: "work" | "personal";
  /** "quick" loans were entered as "EMI and months left", so no interest is shown for them. */
  mode?: "terms" | "quick";
  /** Instalments (and their total) paid before the loan was tracked here. */
  priorPaidCount?: number;
  priorPaidAmount?: number;
  /** The instalments still to come, for a lender whose amounts change from month to month. */
  customSchedule?: { date: string; amount: number }[];
  /** The day of the month the EMI falls on, when `firstEmiDate` can't carry it. */
  emiDay?: number;
}

export type DebtDirection = "owed_to_me" | "i_owe";

/**
 * Money owed between the user and one person: a friend's share of the rent, money lent, money borrowed.
 * What has been settled is not stored: it is the sum of the saved transactions that carry this debt's id.
 */
/** One day of imported work history (git + tickets). One row per user per local date. */
export interface WorkDay extends SyncableEntity {
  userEmail: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** Hours that were expected on this day when it was imported; 0 for a day off. */
  scheduledHours: number;
  commits: WorkCommit[];
  tickets: WorkTicket[];
  strengths: string[];
  improvements: string[];
  summary?: string;
}

export interface WorkCommit {
  /** Local time of day, HH:MM. */
  at: string;
  repo?: string;
  msg: string;
  add: number;
  del: number;
  ticket?: string;
}

export interface WorkTicket {
  id: string;
  title: string;
  done: boolean;
  reopened: boolean;
  estimateHours?: number;
  /** Time logged on this day. */
  loggedHours?: number;
}

export interface Debt extends SyncableEntity {
  userEmail: string;
  person: string;
  normalizedPerson: string;
  direction: DebtDirection;
  amount: number;
  reason?: string;
  /** YYYY-MM-DD: when it arose */
  date: string;
  dueDate?: string;
  /** Set when this is a friend's share of an expense you paid (a split) */
  expenseId?: string;
  /** The payment that handed over the money (lent) or brought it in (borrowed); not spending or income */
  originTxId?: string;
  writtenOff?: boolean;
  /** person|direction|amount|date|expense: the Drive-sync business key */
  debtKey: string;
  context?: "work" | "personal";
}
