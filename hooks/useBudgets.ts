import { useLiveQuery } from 'dexie-react-hooks';
import { budgetsRepo } from '../repositories/budgetsRepo';
import { Budget } from '../lib/types/db';
import { typedDb } from '../db/dexie';

interface BudgetOptions {
  userEmail?: string;
  month?: string;
  walletId?: string;
}

/**
 * Hook for fetching and observing budgets
 */
export function useBudgets(options: BudgetOptions = {}) {
  const { userEmail, month, walletId } = options;
  const budgets = useLiveQuery(
    async () => {
      const all = await budgetsRepo.getAllBudgets();
      return all.filter((b) => {
        if (userEmail && b.userEmail !== userEmail) return false;
        if (month && b.month !== month) return false;
        if (walletId && b.walletId !== walletId) return false;
        return true;
      });
    },
    [userEmail, month, walletId]
  );

  return {
    budgets: (budgets || []) as Budget[],
    isLoading: budgets === undefined,
  };
}

export function useBudget(id: string | undefined) {
  const budget = useLiveQuery(
    async () => {
      if (!id) return null;
      return await typedDb.budgets.get(id);
    },
    [id]
  );

  return {
    budget: budget as Budget | undefined,
    isLoading: budget === undefined,
  };
}
