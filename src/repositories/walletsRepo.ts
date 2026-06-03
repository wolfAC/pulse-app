import { Wallet } from "@/db/entities";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";

/**
 * Wallets Repository
 */
export const walletsRepo = {
  async getAll(): Promise<Wallet[]> {
    return await typedDb.wallets.toArray();
  },

  async getById(id: string): Promise<Wallet | undefined> {
    return await typedDb.wallets.get(id);
  },

  async create(
    wallet: Omit<Wallet, "id" | "createdAt" | "updatedAt">,
  ): Promise<string> {
    const id = generateId();
    await typedDb.wallets.add({
      ...wallet,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return id;
  },

  async updateBalance(id: string, newBalance: number): Promise<boolean> {
    const updated = await typedDb.wallets.update(id, {
      balance: newBalance,
      updatedAt: new Date().toISOString(),
    });
    return updated > 0;
  },

  async update(id: string, updates: Partial<Wallet>): Promise<boolean> {
    const updated = await typedDb.wallets.update(id, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
    return updated > 0;
  },

  async delete(id: string): Promise<void> {
    return await typedDb.wallets.delete(id);
  },
};
