import { typedDb } from "@/db/dexie";
import { normalizeText } from "../text";

export function generateEventKey(title: string, date: string): string {
  return `${normalizeText(title)}_${date}`;
}

export async function isDuplicateEvent(title: string, date: string, userEmail: string): Promise<boolean> {
  const key = generateEventKey(title, date);
  const existing = await typedDb.events.where("normalizedTitle").equals(key).first();

  if (!existing) return false;
  return existing.userEmail === userEmail && existing.startDate === date;
}
