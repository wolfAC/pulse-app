import { typedDb } from "../db/dexie";
import { Budget } from "../lib/types/db";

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
    budget: Omit<Budget, "id" | "createdAt" | "updatedAt">,
  ): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.budgets.add({
      ...budget,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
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
