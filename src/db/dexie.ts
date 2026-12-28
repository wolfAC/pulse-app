import Dexie from "dexie";
import { PulseDatabase, dbSchema, dbSchemaV10, dbSchemaV12, dbSchemaV13, dbSchemaV14, dbSchemaV9 } from "./schema";

/**
 * Dexie Database Instance
 * Fully typed database connection.
 */
export const db = new Dexie("PulseFinanceDB");

// We cast to PulseDatabase for the repository layer to have full type safety
export const typedDb = db as PulseDatabase;

// Version 4: Added Learning Tracker module
db.version(4).stores(dbSchemaV9);

// Version 5: Added userEmail index to analyticsCache
db.version(5).stores(dbSchemaV9);

// Version 6: Ensure learningItems table exists for all clients
db.version(6).stores(dbSchemaV9);

// Version 7: Add userEmail index to learningItems and wallets; make [habitId+date] unique
db.version(7).stores(dbSchemaV9).upgrade(async (tx) => {
  // De-dup habitCheckIns by [habitId+date], keep lowest createdAt
  const all = await tx.table('habitCheckIns').toArray();
  const seen = new Map<string, boolean>();
  const toDelete: string[] = [];
  for (const row of (all as Array<{ id: string; habitId: string; date: string; createdAt: number }>).sort((a, b) => a.createdAt - b.createdAt)) {
    const key = row.habitId + '|' + row.date;
    if (seen.has(key)) { toDelete.push(row.id); } else { seen.set(key, true); }
  }
  if (toDelete.length > 0) await tx.table('habitCheckIns').bulkDelete(toDelete);
});

// Version 8: Add context field indexes; backfill context on existing records
db.version(8).stores(dbSchemaV9).upgrade(async (tx) => {
  const personalTables = ['goals', 'habits', 'learningItems', 'transactions', 'budgets'];
  for (const tableName of personalTables) {
    const table = tx.table(tableName);
    const rows = await table.toArray() as Array<{ id: string; context?: string }>;
    const updates = rows.filter(r => !r.context).map(r => ({ ...r, context: 'personal' }));
    if (updates.length > 0) await table.bulkPut(updates);
  }
  const reviewRows = await tx.table('reviews').toArray() as Array<{ id: string; context?: string }>;
  const reviewUpdates = reviewRows.filter(r => !r.context).map(r => ({ ...r, context: 'work' }));
  if (reviewUpdates.length > 0) await tx.table('reviews').bulkPut(reviewUpdates);
});

// Version 9: Add the aiMemory table (assistant memory, synced)
db.version(9).stores(dbSchemaV9);

// Version 10: recurring payments (the table existed but was never used; now synced and indexed) and loans
db.version(10).stores(dbSchemaV10);

// Version 11: money owed to and by people (the debts table) and a debtId index on transactions
db.version(11).stores(dbSchema);

// Version 12: saved assistant conversations (the aiChats table; device only)
db.version(12).stores(dbSchemaV12);

// Version 13: learning plans (the learningPlans table; synced)
db.version(13).stores(dbSchemaV13);

// Version 14: imported work history (the workDays table; synced)
db.version(14).stores(dbSchemaV14);

export async function migrateTimestampsToEpoch() {
  const CACHE_KEY = "timestamp_migration_v1";

  try {
    const cache = await typedDb.appCache.get(CACHE_KEY);
    if (cache) return;

    console.warn("[Migration] Starting timestamp migration to epoch ms...");

    const tables = Object.keys(dbSchema);
    for (const tableName of tables) {
      const table = typedDb[tableName as keyof PulseDatabase];
      if (!table || typeof table !== 'object' || !('toArray' in table)) continue;

      const records = await (table as { toArray: () => Promise<unknown[]> }).toArray();
      let modifiedCount = 0;

      for (const record of records) {
        let updated = false;
        const current = { ...(record as Record<string, unknown>) };

        const timestampFields = ["createdAt", "updatedAt", "deletedAt"];
        for (const field of timestampFields) {
          const val = current[field];
          if (typeof val === "string") {
            const epoch = new Date(val).getTime();
            if (!isNaN(epoch)) {
              current[field] = epoch;
              updated = true;
            }
          }
        }

        if (updated) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (table as unknown as { update: (id: any, data: unknown) => Promise<void> }).update((record as any).id, current);
          modifiedCount++;
        }
      }
      if (modifiedCount > 0) {
        console.warn(`[Migration] Updated ${modifiedCount} records in ${tableName}`);
      }
    }

    await typedDb.appCache.put({
      id: CACHE_KEY,
      cacheKey: CACHE_KEY,
      data: true,
      expiresAt: 0, // Permanent
    });

    console.warn("[Migration] Timestamp migration completed successfully.");
  } catch (error) {
    console.error("[Migration] Timestamp migration failed:", error);
  }
}

export default db;
