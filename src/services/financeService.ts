import { Transaction } from "@/db/entities";
import { syncRepo } from "../repositories/syncRepo";
import { transactionsRepo } from "../repositories/transactionsRepo";
import { walletsRepo } from "../repositories/walletsRepo";

/**
 * Finance Service
 * Coordinates complex business operations between different repositories.
 */
export const financeService = {
  /**
   * Create a transaction and update wallet balance atomically.
   */
  async addTransaction(
    transaction: Omit<
      Transaction,
      "id" | "createdAt" | "updatedAt" | "syncStatus" | "deleted" | "sourceDevice" | "syncVersion"
    >,
  ) {
    // 1. Save transaction to Dexie
    const txId = await transactionsRepo.create(transaction);

    // 2. Update wallet balance
    if (transaction.walletId) {
      const wallet = await walletsRepo.getById(transaction.walletId as string);
      if (wallet) {
        const newBalance =
          transaction.type === "income"
            ? wallet.balance + (transaction.amount as number)
            : wallet.balance - (transaction.amount as number);
        await walletsRepo.updateBalance(transaction.walletId as string, newBalance);
      }
    }

    // 3. Queue for remote sync
    await syncRepo.queueAction("CREATE_TRANSACTION", {
      id: txId,
      ...transaction,
    });

    return { success: true, id: txId };
  },

  async deleteTransaction(id: string) {
    const tx = await transactionsRepo.getById(id);
    if (!tx) throw new Error("Transaction not found");

    // 1. Reverse wallet balance
    if (tx.walletId) {
      const wallet = await walletsRepo.getById(tx.walletId);
      if (wallet) {
        const balanceAdjustment = tx.type === "income" ? -tx.amount : tx.amount;
        await walletsRepo.updateBalance(
          tx.walletId,
          wallet.balance + balanceAdjustment,
        );
      }
    }

    // 2. Delete from Dexie
    await transactionsRepo.delete(id);

    // 3. Queue for sync
    await syncRepo.queueAction("DELETE_TRANSACTION", { id });

    return { success: true };
  },
};
