import { Budget } from "@/db/entities";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";

/**
 * Budgets Repository
 */
export const budgetsRepo = {
  async getAllBudgets(): Promise<Budget[]> {
    return await typedDb.budgets.toArray();
  },

  async getBudgetsByMonth(month: string, walletId: string): Promise<Budget[]> {
    const allBudgets = await this.getAllBudgets();
    return allBudgets.filter(
      (b: Budget) => b.month === month && b.walletId === walletId,
    );
  },

  async create(
    budget: Omit<Budget, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<string> {
    const id = generateId();
    const now = new Date().toISOString();
    await typedDb.budgets.add({
      ...budget,
      id,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as Budget);
    return id;
  },

  async update(id: string, updates: Partial<Budget>): Promise<boolean> {
    const updated = await typedDb.budgets.update(id, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });

    return updated > 0;
  },

  async delete(id: string): Promise<void> {
    return await typedDb.budgets.delete(id);
  },
};
