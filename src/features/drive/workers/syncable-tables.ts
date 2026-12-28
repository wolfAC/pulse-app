import { Table } from "dexie";
import { typedDb } from "../../../db/dexie";
import { SyncableEntity } from "@/src/db/base/syncable";

/**
 * Single source of truth for which Dexie tables participate in Drive
 * backup/restore/sync. Add an entry here to bring a new table into all of
 * backup.worker.ts, import.worker.ts, sync.worker.ts, and useDrive.ts's
 * applySyncResult at once, instead of touching each hardcoded list.
 */
export interface SyncableTableConfig {
  key: string;
  table: () => Table<SyncableEntity, string>;
  // Field used to detect duplicate records that arrived under different ids
  // (e.g. created offline on two devices). Omit when id-based matching alone
  // is sufficient (e.g. habitCheckIns is already de-duped by a unique Dexie
  // index on [habitId+date]).
  businessKey?: string;
}

const asSyncableTable = <T>(table: Table<T, string>) =>
  table as unknown as Table<SyncableEntity, string>;

export const SYNCABLE_TABLES: SyncableTableConfig[] = [
  { key: "goals", table: () => asSyncableTable(typedDb.goals), businessKey: "normalizedTitle" },
  { key: "reviews", table: () => asSyncableTable(typedDb.reviews), businessKey: "reviewKey" },
  { key: "healthEntries", table: () => asSyncableTable(typedDb.healthEntries), businessKey: "healthKey" },
  { key: "healthWorkouts", table: () => asSyncableTable(typedDb.healthWorkouts), businessKey: "workoutKey" },
  { key: "transactions", table: () => asSyncableTable(typedDb.transactions), businessKey: "duplicateKey" },
  { key: "budgets", table: () => asSyncableTable(typedDb.budgets), businessKey: "id" },
  { key: "savingsGoals", table: () => asSyncableTable(typedDb.savingsGoals), businessKey: "normalizedTitle" },
  { key: "events", table: () => asSyncableTable(typedDb.events), businessKey: "eventKey" },
  { key: "notifications", table: () => asSyncableTable(typedDb.notifications), businessKey: "notificationKey" },
  { key: "habits", table: () => asSyncableTable(typedDb.habits), businessKey: "habitKey" },
  { key: "habitCheckIns", table: () => asSyncableTable(typedDb.habitCheckIns) },
  { key: "learningItems", table: () => asSyncableTable(typedDb.learningItems), businessKey: "learningKey" },
  { key: "learningPlans", table: () => asSyncableTable(typedDb.learningPlans), businessKey: "planKey" },
  { key: "healthMedicines", table: () => asSyncableTable(typedDb.healthMedicines) },
  { key: "recurringTransactions", table: () => asSyncableTable(typedDb.recurringTransactions), businessKey: "recurringKey" },
  { key: "loans", table: () => asSyncableTable(typedDb.loans), businessKey: "normalizedTitle" },
  { key: "debts", table: () => asSyncableTable(typedDb.debts), businessKey: "debtKey" },
  { key: "workDays", table: () => asSyncableTable(typedDb.workDays) },
  { key: "aiMemory", table: () => asSyncableTable(typedDb.aiMemory), businessKey: "memoryKey" },
];
