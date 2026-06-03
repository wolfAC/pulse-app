"use client";

import { BudgetDialog } from "@/features/finance/components/budget-dialog";
import { useBudget } from "@/features/finance/hooks/useBudgets";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { BudgetFormData } from "@/features/finance/types";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { Budget } from "@/lib/validation/schemas";

export default function EditBudgetPage() {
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
    router.back();
  };

  if (!budget || isFetching) return null;

  return (
    <BudgetDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      budget={budget}
      editingBudgetId={id}
      onSave={handleSave}
    />
  );
}
