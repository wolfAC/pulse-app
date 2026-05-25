import Dexie from "dexie";
import { PulseDatabase, dbSchema } from "./schema";

/**
 * Dexie Database Instance
 * Fully typed database connection.
 */
export const db = new Dexie("PulseFinanceDB");

// We cast to PulseDatabase for the repository layer to have full type safety
export const typedDb = db as PulseDatabase;

// Version 1: Initial schema setup
db.version(1).stores(dbSchema);

export default db;
