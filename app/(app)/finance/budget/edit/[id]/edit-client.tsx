"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useBudget } from "@/features/finance/hooks/queries";
import { BudgetFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useUpdateBudget, useDeleteBudget } from "@/features/finance/hooks/mutations";
import { Budget } from "@/lib/validation/schemas";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditBudgetPage() {
  const close = useCloseRoute();
  const updateBudget = useUpdateBudget();
  const id = useEditParam() ?? "";
  const { budget, isLoading: isFetching } = useBudget(id);

  const deleteBudget = useDeleteBudget();

  const handleDelete = async () => {
    try {
      await deleteBudget.mutateAsync(String(budget!.id));
      toast({ title: "Budget deleted", description: "The budget has been removed." });
      close();
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to delete budget", description: error instanceof Error ? error.message : "Something went wrong." });
    }
  };

  const handleSave = async (data: BudgetFormData) => {
    if (!budget) return;
    try {
      await updateBudget.mutateAsync({ id: budget.id, updates: data as Partial<Budget> });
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
      onDelete={() => void handleDelete()}
      defaultTab="budget"
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      budgetProps={{ budget, editingBudgetId: id, onSave: handleSave }}
    />
  );
}
