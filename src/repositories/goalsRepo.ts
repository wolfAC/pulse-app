import { HabitGoal, SavingsGoal } from "@/db/entities";
import { Goal } from "@/features/goals/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";
import { normalizeText } from "../lib/validation/text";

/**
 * Goals Repository
 * Handles both general habit goals and financial savings goals.
 */
export const goalsRepo = {
  // =========================
  // Habit Goals
  // =========================
  async getHabitGoals(userEmail?: string): Promise<HabitGoal[]> {
    if (userEmail) {
      return await typedDb.goals.where("userEmail").equals(userEmail).toArray();
    }
    return await typedDb.goals.toArray();
  },

  async createHabitGoal(
    goal: Omit<HabitGoal, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<{ id: string, isDuplicate: boolean }> {
    const id = generateId();
    const now = Date.now();
    const normalizedTitle = normalizeText(goal.title as string);

    const existing = await typedDb.goals
      .where("normalizedTitle")
      .equals(normalizedTitle)
      .and((g) => g.userEmail === goal.userEmail)
      .first();

    if (existing) {
      // Upsert strategy: update existing record instead of inserting duplicate
      await typedDb.goals.update(existing.id, {
        ...goal,
        normalizedTitle,
        updatedAt: now,
      });
      return { id: existing.id, isDuplicate: true };
    }

    await typedDb.goals.add({
      ...goal,
      normalizedTitle,
      id,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as HabitGoal);
    return { id, isDuplicate: false };
  },

  async updateHabitGoal(
    id: string,
    updates: Partial<HabitGoal> | Partial<Goal>,
  ): Promise<boolean> {
    const finalUpdates: Partial<HabitGoal> = { ...updates };
    if ("title" in updates && updates.title) {
      finalUpdates.normalizedTitle = normalizeText(updates.title);
    }

    const updated = await typedDb.goals.update(id, {
      ...finalUpdates,
      updatedAt: Date.now(),
    } as Partial<HabitGoal>);
    return updated > 0;
  },

  async deleteHabitGoal(id: string): Promise<void> {
    return await typedDb.goals.delete(id);
  },

  async markHabitDone(id: string, date: string): Promise<void> {
    const goal = await typedDb.goals.get(id);
    if (!goal) return;

    const completedDates = goal.completedDates || [];
    if (completedDates.includes(date)) {
      await typedDb.goals.update(id, {
        completedDates: completedDates.filter((d: string) => d !== date),
        updatedAt: Date.now(),
      });
    } else {
      await typedDb.goals.update(id, {
        completedDates: [...completedDates, date],
        updatedAt: Date.now(),
      });
    }
  },

  // =========================
  // Savings Goals
  // =========================
  async getSavingsGoals(userEmail?: string): Promise<SavingsGoal[]> {
    if (userEmail) {
      return await typedDb.savingsGoals
        .where("userEmail")
        .equals(userEmail)
        .toArray();
    }
    return await typedDb.savingsGoals.toArray();
  },

  async createSavingsGoal(
    goal: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<{ id: string, isDuplicate: boolean }> {
    const id = generateId();
    const now = Date.now();
    const normalizedTitle = normalizeText(goal.title as string);

    const existing = await typedDb.savingsGoals
      .where("normalizedTitle")
      .equals(normalizedTitle)
      .and((g) => g.userEmail === goal.userEmail)
      .first();

    if (existing) {
      // Upsert strategy: update existing record instead of inserting duplicate
      await typedDb.savingsGoals.update(existing.id, {
        ...goal,
        normalizedTitle,
        updatedAt: now,
      });
      return { id: existing.id, isDuplicate: true };
    }

    await typedDb.savingsGoals.add({
      ...goal,
      normalizedTitle,
      id,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as SavingsGoal);
    return { id, isDuplicate: false };
  },

  async updateSavingsGoal(
    id: string,
    updates: Partial<SavingsGoal>,
  ): Promise<boolean> {
    const finalUpdates: Partial<SavingsGoal> = { ...updates };
    if ("title" in updates && updates.title) {
      finalUpdates.normalizedTitle = normalizeText(updates.title);
    }

    const updated = await typedDb.savingsGoals.update(id, {
      ...finalUpdates,
      updatedAt: Date.now(),
    });
    return updated > 0;
  },

  async deleteSavingsGoal(id: string): Promise<void> {
    return await typedDb.savingsGoals.delete(id);
  },
};
