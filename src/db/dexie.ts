import Dexie from "dexie";
import { PulseDatabase, dbSchema } from "./schema";

/**
 * Dexie Database Instance
 * Fully typed database connection.
 */
export const db = new Dexie("PulseFinanceDB");

// We cast to PulseDatabase for the repository layer to have full type safety
export const typedDb = db as PulseDatabase;

// Version 4: Added Learning Tracker module
db.version(4).stores(dbSchema);

/**
 * Migration utility to convert timestamps from ISO 8601 strings to epoch numbers.
 * Should be run once per device.
 */
interface BaseEntity {
  id: string | number;
}

export async function migrateTimestampsToEpoch() {
  const CACHE_KEY = "timestamp_migration_v1";

  try {
    const cache = await typedDb.appCache.get(CACHE_KEY);
    if (cache) return;

    console.log("[Migration] Starting timestamp migration to epoch ms...");

    const tables = Object.keys(dbSchema);
    for (const tableName of tables) {
      const table = typedDb[tableName as keyof PulseDatabase];
      if (!table || typeof table !== 'object' || !('toArray' in table)) continue;

      const records = await (table as any).toArray();
      let modifiedCount = 0;

      for (const record of records) {
        let updated = false;
        const current = { ...record };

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
          await (table as any).update(record.id, current);
          modifiedCount++;
        }
      }
      if (modifiedCount > 0) {
        console.log(`[Migration] Updated ${modifiedCount} records in ${tableName}`);
      }
    }

    await typedDb.appCache.put({
      id: CACHE_KEY,
      cacheKey: CACHE_KEY,
      data: true,
      expiresAt: 0, // Permanent
    });

    console.log("[Migration] Timestamp migration completed successfully.");
  } catch (error) {
    console.error("[Migration] Timestamp migration failed:", error);
  }
}

export default db;
