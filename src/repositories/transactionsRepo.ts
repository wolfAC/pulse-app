import { Transaction } from "@/db/entities";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";
import { generateTransactionDuplicateKey } from "@/lib/validation/duplicate-checks/transaction.validator";

interface PaginationOptions {
  userEmail?: string;
  walletId?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
  all?: boolean;
}

/**
 * Transactions Repository
 */
export const transactionsRepo = {
  /**
   * Fetch a single transaction by ID
   */
  async getById(id: string): Promise<Transaction | undefined> {
    return await typedDb.transactions.get(id);
  },

  /** Like getById, but hides soft-deleted records (for screens). */
  async getActive(id: string): Promise<Transaction | undefined> {
    const tx = await typedDb.transactions.get(id);
    return tx && !tx.deleted ? tx : undefined;
  },

  /** A person's live transactions from `sinceDay` (YYYY-MM-DD) on, newest last. Used by the assistant's calculator. */
  async getActiveSince(userEmail: string, sinceDay: string): Promise<Transaction[]> {
    const rows = await typedDb.transactions
      .where("userEmail")
      .equals(userEmail)
      .filter((t) => !t.deleted && (t.transactionDate ?? "") >= sinceDay)
      .toArray();
    return rows.sort((a, b) => a.transactionDate.localeCompare(b.transactionDate));
  },

  /**
   * Fetch paginated transactions
   */
  async getPaginated({
    userEmail,
    walletId,
    categoryId,
    startDate,
    endDate,
    limit,
    offset = 0,
    all = false,
  }: PaginationOptions): Promise<Transaction[]> {
    let collection = typedDb.transactions.toCollection();

    // Indexed filters
    if (userEmail) {
      collection = typedDb.transactions.where("userEmail").equals(userEmail);
    } else if (walletId) {
      collection = typedDb.transactions.where("walletId").equals(walletId);
    } else if (categoryId) {
      collection = typedDb.transactions.where("categoryId").equals(categoryId);
    }

    // Exclude soft-deleted records
    collection = collection.filter((t: Transaction) => !t.deleted);

    // Date filters
    if (startDate || endDate) {
      const start = startDate ?? "1900-01-01";
      const end = endDate ?? "9999-12-31";

      collection = collection.filter((t: Transaction) => {
        return t.transactionDate >= start && t.transactionDate <= end;
      });
    }

    // Pagination
    if (!all && limit !== undefined) {
      collection = collection.offset(offset).limit(limit);
    } else if (offset > 0) {
      collection = collection.offset(offset);
    }

    return await collection.toArray();
  },

  /**
   * Create a single transaction
   */
  async create(
    transaction: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion" | "syncStatus">,
  ): Promise<string> {
    const id = generateId();
    const now = Date.now();

    const duplicateKey = generateTransactionDuplicateKey(
      transaction.amount as number,
      transaction.transactionDate as string,
      (transaction.counterParty as string) || "unknown",
      (transaction.note as string) || "",
    );

    await typedDb.transaction("rw", typedDb.transactions, async () => {
      await typedDb.transactions.add({
        ...transaction,
        id,
        duplicateKey,
        createdAt: now,
        updatedAt: now,
        syncStatus: "pending",
        deleted: false,
        sourceDevice: "web",
        syncVersion: 1,
      } as Transaction);
    });

    return id;
  },

  /**
   * Update transaction
   */
  async update(id: string, updates: Partial<Transaction>): Promise<boolean> {
    const updated = await typedDb.transactions.update(id, {
      ...updates,
      updatedAt: Date.now(),
    });

    return updated > 0;
  },

  /**
   * Soft-delete transaction (preserves tombstone for Drive sync)
   */
  async delete(id: string): Promise<void> {
    const record = await typedDb.transactions.get(id);
    if (!record) return;
    await typedDb.transactions.update(id, {
      deleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
  },

  /**
   * Permanently remove a transaction (use only for purge/admin flows)
   */
  async hardDelete(id: string): Promise<void> {
    await typedDb.transactions.delete(id);
  },

  /**
   * Bulk create transactions
   */
  async createMany(
    transactions: Omit<Transaction, "id" | "updatedAt" | "syncStatus">[],
  ): Promise<string[]> {
    const now = Date.now();

    const entries = transactions.map((t) => ({
      ...t,
      id: generateId(),
      duplicateKey: generateTransactionDuplicateKey(
        t.amount as number,
        t.transactionDate as string,
        (t.counterParty as string) || "unknown",
        (t.note as string) || "",
      ),
      updatedAt: now,
      syncStatus: "pending",
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    })) as Transaction[];

    await typedDb.transaction("rw", typedDb.transactions, async () => {
      await typedDb.transactions.bulkAdd(entries);
    });

    return entries.map((e) => e.id);
  },

  /**
   * Monthly summary
   */
  async getMonthlySummary(
    month: string,
    walletId: string,
  ): Promise<{ total: number; count: number }> {
    const transactions = await typedDb.transactions
      .where("walletId")
      .equals(walletId)
      .filter((t: Transaction) => !t.deleted && t.transactionDate.startsWith(month))
      .toArray();

    return transactions.reduce(
      (acc: { total: number; count: number }, t: Transaction) => {
        acc.total += t.amount;
        acc.count += 1;
        return acc;
      },
      {
        total: 0,
        count: 0,
      },
    );
  },
};
