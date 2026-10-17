import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { budgetsRepo } from "@/repositories/budgetsRepo";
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
