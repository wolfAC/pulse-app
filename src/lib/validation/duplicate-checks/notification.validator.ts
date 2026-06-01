import { typedDb } from "@/db/dexie";
import { normalizeText } from "../text";

export async function isDuplicateNotification(title: string, date: string, userEmail: string): Promise<boolean> {
  const normalizedTitle = normalizeText(title);
  const existing = await typedDb.notifications
    .where("normalizedTitle")
    .eq(normalizedTitle)
    .and(entry => entry.userEmail === userEmail && entry.scheduledDate === date)
    .first();

  return !!existing;
}
