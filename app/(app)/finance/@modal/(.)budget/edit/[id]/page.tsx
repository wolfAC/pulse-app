"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useBudget } from "@/features/finance/hooks/useBudgets";
import { BudgetFormData } from "@/features/finance/types";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { Budget } from "@/lib/validation/schemas";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditBudgetModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { budget, isLoading: isFetching } = useBudget(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: BudgetFormData) => {
    if (!budget) return;
    await budgetsRepo.update(budget.id, data as Partial<Budget>);
  };

  if (!budget || isFetching) return null;

  return (
    <FinanceDialog
      open={true}
      defaultTab="budget"
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      budgetProps={{ budget, editingBudgetId: id, onSave: handleSave }}
    />
  );
}
