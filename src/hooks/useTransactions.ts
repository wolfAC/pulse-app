import { useLiveQuery } from 'dexie-react-hooks';
import { transactionsRepo } from '../repositories/transactionsRepo';
import { Transaction } from '../lib/types/db';
import { typedDb } from '../db/dexie';

interface TransactionOptions {
  userEmail?: string;
  walletId?: string;
  categoryId?: string;
  limit?: number;
  offset?: number;
  all?: boolean;
}

/**
 * Hook for fetching and observing transactions
 */
export function useTransactions({
  userEmail,
  walletId,
  categoryId,
  limit = 50,
  offset = 0,
  all = false,
}: TransactionOptions = {}) {
  const transactions = useLiveQuery(
    async () => {
      return await transactionsRepo.getPaginated({
        userEmail,
        walletId,
        categoryId,
        limit,
        offset,
        all,
      });
    },
    [userEmail, walletId, categoryId, limit, offset, all]
  );

  return {
    transactions: (transactions || []) as Transaction[],
    isLoading: transactions === undefined,
  };
}

export function useTransaction(id: string | undefined) {
  const transaction = useLiveQuery(
    async () => {
      if (!id) return null;
      return await typedDb.transactions.get(id);
    },
    [id]
  );

  return {
    transaction: transaction as Transaction | undefined,
    isLoading: transaction === undefined,
  };
}
