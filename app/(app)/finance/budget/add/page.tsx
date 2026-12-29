"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { BudgetFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useCreateBudget } from "@/features/finance/hooks/mutations";


export default function AddBudgetPage() {
  const close = useCloseRoute();
  const createBudget = useCreateBudget();
  const currentEmail = useCurrentEmail();

  const handleSave = async (data: BudgetFormData) => {
    if (!currentEmail) return;
    try {
      await createBudget.mutateAsync({ ...data, userEmail: currentEmail });
      toast({
        title: "Budget added",
        description: "Your budget has been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add budget",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while saving the budget.",
      });
      throw error;
    }
  };

  return (
    <FinanceDialog
      open={true}
      defaultTab="budget"
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      budgetProps={{ onSave: handleSave }}
    />
  );
}
