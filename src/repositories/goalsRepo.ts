import { HabitGoal, SavingsGoal } from "@/db/entities";
import { typedDb } from "../db/dexie";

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
    goal: Omit<HabitGoal, "id" | "createdAt" | "updatedAt">,
  ): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.goals.add({
      ...goal,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as HabitGoal);
    return id;
  },

  async updateHabitGoal(
    id: string,
    updates: Partial<HabitGoal>,
  ): Promise<boolean> {
    const updated = await typedDb.goals.update(id, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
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
        updatedAt: new Date().toISOString(),
      });
    } else {
      await typedDb.goals.update(id, {
        completedDates: [...completedDates, date],
        updatedAt: new Date().toISOString(),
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
    goal: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt">,
  ): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.savingsGoals.add({
      ...goal,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as SavingsGoal);
    return id;
  },

  async updateSavingsGoal(
    id: string,
    updates: Partial<SavingsGoal>,
  ): Promise<boolean> {
    const updated = await typedDb.savingsGoals.update(id, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
    return updated > 0;
  },

  async deleteSavingsGoal(id: string): Promise<void> {
    return await typedDb.savingsGoals.delete(id);
  },
};
