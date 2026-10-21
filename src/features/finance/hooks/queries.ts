import { useQuery } from "@tanstack/react-query";

import { Wallet } from "@/db/entities";
import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { walletsRepo } from "@/repositories/walletsRepo";

import { Budget, BudgetOptions, Transaction, TransactionOptions } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.finance.all`.

export function useTransactions({
  userEmail,
  walletId,
  categoryId,
  limit = 50,
  offset = 0,
  all = false,
}: TransactionOptions = {}) {
  const options = { userEmail, walletId, categoryId, limit, offset, all };
  const query = useQuery({
    queryKey: [...keys.finance.transactions(userEmail ?? ""), options],
    queryFn: () => transactionsRepo.getPaginated(options),
    ...localQueryOptions,
  });
  return { transactions: (query.data ?? []) as Transaction[], isLoading: query.isPending };
}

export function useTransaction(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.finance.transaction(id ?? ""),
    queryFn: async () => (await transactionsRepo.getActive(id as string)) ?? null,
    enabled: !!id,
    ...localQueryOptions,
  });
  return { transaction: (query.data ?? undefined) as Transaction | undefined, isLoading: query.isPending };
}

export function useWallets() {
  const query = useQuery({
    queryKey: keys.finance.wallets(""),
    queryFn: () => walletsRepo.getAll(),
    ...localQueryOptions,
  });
  return { wallets: (query.data ?? []) as Wallet[], isLoading: query.isPending };
}

export function useBudgets({ userEmail, month, walletId }: BudgetOptions = {}) {
  const query = useQuery({
    queryKey: keys.finance.budgets(userEmail ?? ""),
    queryFn: () => budgetsRepo.getAllBudgets(userEmail),
    ...localQueryOptions,
    select: (all) =>
      all.filter((b) => (!month || b.month === month) && (!walletId || b.walletId === walletId)),
  });
  return { budgets: (query.data ?? []) as Budget[], isLoading: query.isPending };
}

export function useBudget(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.finance.budget(id ?? ""),
    queryFn: async () => (await budgetsRepo.getBudget(id as string)) ?? null,
    enabled: !!id,
    ...localQueryOptions,
  });
  return { budget: (query.data ?? undefined) as Budget | undefined, isLoading: query.isPending };
}
