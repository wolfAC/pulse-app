import { Budget } from "@/db/entities";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";

/**
 * Budgets Repository
 */
export const budgetsRepo = {
  async getAllBudgets(userEmail?: string): Promise<Budget[]> {
    if (userEmail) {
      return await typedDb.budgets
        .where("userEmail")
        .equals(userEmail)
        .filter((b) => !b.deleted)
        .toArray();
    }
    return await typedDb.budgets.filter((b) => !b.deleted).toArray();
  },

  async getBudget(id: string): Promise<Budget | undefined> {
    const budget = await typedDb.budgets.get(id);
    return budget && !budget.deleted ? budget : undefined;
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
    const now = Date.now();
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
      updatedAt: Date.now(),
    });

    return updated > 0;
  },

  async delete(id: string): Promise<void> {
    const record = await typedDb.budgets.get(id);
    if (!record) return;
    await typedDb.budgets.update(id, {
      deleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
  },

  /**
   * Permanently remove a budget (use only for purge/admin flows)
   */
  async hardDelete(id: string): Promise<void> {
    return await typedDb.budgets.delete(id);
  },
};
