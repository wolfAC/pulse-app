import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { debtsRepo, type DebtUpdate, type NewDebt } from "@/repositories/debtsRepo";
import { loansRepo } from "@/repositories/loansRepo";
import { prefsRepo } from "@/repositories/prefsRepo";
import { dropFinanceCache, recurringRepo, type NewRecurring, type RecurringUpdate } from "@/repositories/recurringRepo";
import { todayLocal } from "../utils/recurrence";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { financeService } from "@/services/financeService";

// Mutation hooks: call the repo/service, then invalidate. No toasts here — the page owns feedback.
// Savings goals live in goalsRepo; use the savings mutations from features/goals/hooks/mutations.

function useInvalidateFinance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.finance.all });
}

export function useAddTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (input: Parameters<typeof financeService.addTransaction>[0]) => financeService.addTransaction(input),
    onSuccess: invalidate,
  });
}

export function useImportTransactions() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (input: Parameters<typeof transactionsRepo.createMany>[0]) => transactionsRepo.createMany(input),
    onSuccess: invalidate,
  });
}

export function useUpdateTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof transactionsRepo.update>[1] }) =>
      transactionsRepo.update(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => transactionsRepo.delete(id), onSuccess: invalidate });
}

export function useCreateBudget() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (input: Parameters<typeof budgetsRepo.create>[0]) => budgetsRepo.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdateBudget() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof budgetsRepo.update>[1] }) =>
      budgetsRepo.update(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteBudget() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => budgetsRepo.delete(id), onSuccess: invalidate });
}

export function useAddRecurring() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (input: NewRecurring) => recurringRepo.create(input), onSuccess: invalidate });
}

export function useUpdateRecurring() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: RecurringUpdate }) => recurringRepo.update(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteRecurring() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => recurringRepo.remove(id), onSuccess: invalidate });
}

/** Records a due payment as a transaction (the amount and date can be changed for this one). */
export function usePostRecurring() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, due, amount, date }: { id: string; due: string; amount?: number; date?: string }) =>
      recurringRepo.post(id, due, { amount, date }),
    onSuccess: invalidate,
  });
}

export function useSkipRecurring() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, due }: { id: string; due: string }) => recurringRepo.skip(id, due),
    onSuccess: invalidate,
  });
}

export function useAddLoan() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (input: Parameters<typeof loansRepo.create>[0]) => loansRepo.create(input), onSuccess: invalidate });
}

export function useDeleteLoan() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => loansRepo.remove(id), onSuccess: invalidate });
}

export function useLinkLoanPayments() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ loanId, txIds }: { loanId: string; txIds: string[] }) => loansRepo.linkTransactions(loanId, txIds),
    onSuccess: invalidate,
  });
}

/** Saves what is in the bank today (or forgets it with null) and drops the cached figures built on it. */
export function useSetCashBalance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userEmail, amount, asOf }: { userEmail: string; amount: number | null; /** The day the balance was true; today when left out */ asOf?: string }) => {
      await prefsRepo.updatePrefs({ cashBalance: amount === null ? null : { amount, asOf: asOf ?? todayLocal() } });
      await dropFinanceCache(userEmail);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.prefs });
      void queryClient.invalidateQueries({ queryKey: keys.finance.all });
    },
  });
}

export function useAddDebt() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (input: NewDebt) => debtsRepo.create(input), onSuccess: invalidate });
}

export function useUpdateDebt() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: ({ id, updates }: { id: string; updates: DebtUpdate }) => debtsRepo.update(id, updates), onSuccess: invalidate });
}

export function useDeleteDebt() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => debtsRepo.remove(id), onSuccess: invalidate });
}

export function useWriteOffDebt() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: ({ id, off }: { id: string; off: boolean }) => debtsRepo.writeOff(id, off), onSuccess: invalidate });
}

/** Records a payment against a debt as a real transaction. */
export function useRecordDebtPayment() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ debtId, amount, date }: { debtId: string; amount: number; date: string }) => debtsRepo.recordPayment(debtId, { amount, date }),
    onSuccess: invalidate,
  });
}

export function useLinkDebtPayments() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ debtId, txIds }: { debtId: string; txIds: string[] }) => debtsRepo.linkTransactions(debtId, txIds),
    onSuccess: invalidate,
  });
}

export function useSetDebtOrigin() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ debtId, txId }: { debtId: string; txId: string | null }) => debtsRepo.setOrigin(debtId, txId),
    onSuccess: invalidate,
  });
}

export function useSplitExpense() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ expenseId, shares }: { expenseId: string; shares: Parameters<typeof debtsRepo.splitExpense>[1] }) => debtsRepo.splitExpense(expenseId, shares),
    onSuccess: invalidate,
  });
}
