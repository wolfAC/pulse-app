import { Goal, SavingsGoal } from "@/db/entities";
import { Goal as GoalFeatureType } from "@/features/goals/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";
import { normalizeText } from "../lib/validation/text";

/**
 * Goals Repository
 * Handles outcome-based goals and financial savings goals.
 */
export const goalsRepo = {
  // =========================
  // Outcome Goals
  // =========================
  async getGoals(userEmail?: string): Promise<Goal[]> {
    if (userEmail) {
      return await typedDb.goals
        .where("userEmail")
        .equals(userEmail)
        .filter((g) => !g.deleted)
        .toArray();
    }
    return await typedDb.goals.filter((g) => !g.deleted).toArray();
  },

  async getGoal(id: string): Promise<Goal | undefined> {
    const goal = await typedDb.goals.get(id);
    return goal && !goal.deleted ? goal : undefined;
  },

  async createGoal(
    goal: Omit<Goal, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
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
    } as Goal);
    return { id, isDuplicate: false };
  },

  async updateGoal(
    id: string,
    updates: Partial<Goal> | Partial<GoalFeatureType>,
  ): Promise<boolean> {
    const finalUpdates: Partial<Goal> = { ...updates };
    if ("title" in updates && updates.title) {
      finalUpdates.normalizedTitle = normalizeText(updates.title);
    }

    const updated = await typedDb.goals.update(id, {
      ...finalUpdates,
      updatedAt: Date.now(),
    } as Partial<Goal>);
    return updated > 0;
  },

  async deleteGoal(id: string): Promise<void> {
    const record = await typedDb.goals.get(id);
    if (!record) return;
    await typedDb.goals.update(id, {
      deleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
  },

  // =========================
  // Savings Goals
  // =========================
  async getSavingsGoals(userEmail?: string): Promise<SavingsGoal[]> {
    if (userEmail) {
      return await typedDb.savingsGoals
        .where("userEmail")
        .equals(userEmail)
        .filter((g) => !g.deleted)
        .toArray();
    }
    return await typedDb.savingsGoals.filter((g) => !g.deleted).toArray();
  },

  async getSavingsGoal(id: string): Promise<SavingsGoal | undefined> {
    const goal = await typedDb.savingsGoals.get(id);
    return goal && !goal.deleted ? goal : undefined;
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
    const record = await typedDb.savingsGoals.get(id);
    if (!record) return;
    await typedDb.savingsGoals.update(id, {
      deleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
  },
};
