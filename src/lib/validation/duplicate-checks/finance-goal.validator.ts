import { typedDb } from "@/db/dexie";
import { normalizeText } from "../text";

export async function isDuplicateGoal(title: string, userEmail: string): Promise<boolean> {
  const normalizedTitle = normalizeText(title);
  const existing = await typedDb.goals
    .where("normalizedTitle")
    .eq(normalizedTitle)
    .and(entry => entry.userEmail === userEmail && entry.status === "active")
    .first();

  return !!existing;
}

export async function isDuplicateSavingsGoal(title: string, userEmail: string): Promise<boolean> {
  const normalizedTitle = normalizeText(title);
  const existing = await typedDb.savingsGoals
    .where("normalizedTitle")
    .eq(normalizedTitle)
    .and(entry => entry.userEmail === userEmail)
    .first();

  return !!existing;
}

export async function isDuplicateCategory(name: string): Promise<boolean> {
  const normalizedName = normalizeText(name);
  const existing = await typedDb.categories
    .where("normalizedName")
    .eq(normalizedName)
    .first();

  return !!existing;
}
