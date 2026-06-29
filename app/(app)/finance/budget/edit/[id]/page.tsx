"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useBudget } from "@/features/finance/hooks/useBudgets";
import { BudgetFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { Budget } from "@/lib/validation/schemas";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditBudgetPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const id = useEditParam() ?? "";
  const { budget, isLoading: isFetching } = useBudget(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: BudgetFormData) => {
    if (!budget) return;
    try {
      await budgetsRepo.update(budget.id, data as Partial<Budget>);
      toast({
        title: "Budget updated",
        description: "Your changes have been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update budget",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while updating the budget.",
      });
      throw error;
    }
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
