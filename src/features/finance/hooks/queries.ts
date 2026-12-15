import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { Wallet } from "@/db/entities";
import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import type { Debt, Loan, RecurringTransaction } from "@/db/types";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { debtsRepo } from "@/repositories/debtsRepo";
import { loansRepo, type PaidStats } from "@/repositories/loansRepo";
import { recurringRepo } from "@/repositories/recurringRepo";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { walletsRepo } from "@/repositories/walletsRepo";

import { owedByMeList } from "../utils/debts";
import { buildOutlook, forecastLoan, type Outlook } from "../utils/forecast";
import { dueItems, todayLocal } from "../utils/recurrence";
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

/** Recurring payments (EMIs, rent, subscriptions), the soonest due first. */
export function useRecurring(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.finance.recurring(userEmail ?? ""),
    queryFn: () => recurringRepo.list(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return { recurring: (query.data ?? []) as RecurringTransaction[], isLoading: query.isPending };
}

/** The recurring payments whose due date has come, for the banner and the reminder. */
export function useDueRecurring(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.finance.recurring(userEmail ?? ""),
    queryFn: () => recurringRepo.list(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
    select: (all) => dueItems(all, todayLocal()),
  });
  return { due: (query.data ?? []) as RecurringTransaction[], isLoading: query.isPending };
}

/** Loans, with the instalments paid so far counted from the saved transactions. */
export function useLoans(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.finance.loans(userEmail ?? ""),
    queryFn: async () => ({
      loans: await loansRepo.list(userEmail as string),
      paid: await loansRepo.paidByLoan(userEmail as string),
    }),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return {
    loans: (query.data?.loans ?? []) as Loan[],
    paid: (query.data?.paid ?? {}) as Record<string, PaidStats>,
    isLoading: query.isPending,
  };
}

/** Saved payments that look like this loan's but are not counted towards it yet (loaded when the link dialog opens). */
export function useLoanLinkCandidates(loanId: string | null) {
  const query = useQuery({
    queryKey: keys.finance.loanCandidates(loanId ?? ""),
    queryFn: () => loansRepo.linkCandidates(loanId as string),
    enabled: !!loanId,
    ...localQueryOptions,
  });
  return { candidates: query.data ?? [], isLoading: query.isPending && !!loanId };
}

/**
 * The look ahead: income and payments for the next `horizonMonths`, a balance walk when the balance is
 * known, and the debt overview. Worked out here from the saved loans, recurring payments and transactions.
 */
export function useOutlook(userEmail: string | undefined, horizonMonths: number): Outlook {
  const { recurring } = useRecurring(userEmail);
  const { loans, paid } = useLoans(userEmail);
  const { transactions } = useTransactions({ userEmail, all: true });
  const { debts, settled } = useDebts(userEmail);
  const balance = usePrefs((p) => p.cashBalance).data ?? null;
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const today = todayLocal();

  return useMemo(
    () =>
      buildOutlook({
        today,
        horizonMonths,
        startingBalance: balance?.amount ?? null,
        balanceAsOf: balance?.asOf ?? null,
        recurring,
        loans: loans.map((l) => forecastLoan(l, paid[l.id] ?? { count: 0, amount: 0 })),
        owedByMe: owedByMeList(debts, settled),
        transactions,
        currency,
      }),
    [today, horizonMonths, balance, recurring, loans, paid, debts, settled, transactions, currency],
  );
}

/** Money owed to and by people, with what has been paid against each one. */
export function useDebts(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.finance.debts(userEmail ?? ""),
    queryFn: async () => ({
      debts: await debtsRepo.list(userEmail as string),
      settled: await debtsRepo.settledByDebt(userEmail as string),
    }),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return {
    debts: (query.data?.debts ?? []) as Debt[],
    settled: (query.data?.settled ?? {}) as Record<string, number>,
    isLoading: query.isPending,
  };
}

/** Saved payments that look like this person's (loaded when a link dialog opens). */
export function useDebtLinkCandidates(debtId: string | null, role: "settlement" | "origin") {
  const query = useQuery({
    queryKey: keys.finance.debtCandidates(debtId ?? "", role),
    queryFn: () => debtsRepo.linkCandidates(debtId as string, role),
    enabled: !!debtId,
    ...localQueryOptions,
  });
  return { candidates: query.data ?? [], isLoading: query.isPending && !!debtId };
}
