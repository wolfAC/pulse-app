import { typedDb } from "@/db/dexie";
import { normalizeText } from "../text";

export async function isDuplicateNotification(
  title: string,
  date: string,
  userEmail: string,
): Promise<boolean> {
  const normalizedTitle = normalizeText(title);
  const existing = await typedDb.notifications
    .where("normalizedTitle")
    .equals(normalizedTitle)
    .and(
      (entry) => entry.userEmail === userEmail && entry.scheduledFor === date,
    )
    .first();

  return !!existing;
}
