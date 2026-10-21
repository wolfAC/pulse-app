"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useBudget } from "@/features/finance/hooks/queries";
import { BudgetFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useUpdateBudget } from "@/features/finance/hooks/mutations";
import { Budget } from "@/lib/validation/schemas";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditBudgetPage() {
  const router = useRouter();
  const updateBudget = useUpdateBudget();
  const id = useEditParam() ?? "";
  const { budget, isLoading: isFetching } = useBudget(id);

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
      defaultTab="budget"
      onOpenChange={(open) => {
        if (!open) {
          router.back();
        }
      }}
      budgetProps={{ budget, editingBudgetId: id, onSave: handleSave }}
    />
  );
}
