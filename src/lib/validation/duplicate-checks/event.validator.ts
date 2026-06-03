import { typedDb } from "@/db/dexie";
import { normalizeText } from "../text";

export async function isDuplicateEvent(title: string, date: string, userEmail: string): Promise<boolean> {
  const normalizedTitle = normalizeText(title);
  const existing = await typedDb.events
    .where("normalizedTitle")
    .equals(normalizedTitle)
    .and(entry => entry.userEmail === userEmail && entry.startDate === date)
    .first();

  return !!existing;
}
