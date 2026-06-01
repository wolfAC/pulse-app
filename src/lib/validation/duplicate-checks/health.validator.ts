import { typedDb } from "@/db/dexie";

export function generateHealthKey(date: string, type: string): string {
  return `${date}_${type}`;
}

export async function isDuplicateHealthEntry(key: string): Promise<boolean> {
  const existing = await typedDb.healthEntries
    .where("healthKey")
    .eq(key)
    .first();

  return !!existing;
}
