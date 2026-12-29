"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { SavingsGoalFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useCreateSavingsGoal } from "@/features/goals/hooks/mutations";


export default function AddSavingsGoalPage() {
  const close = useCloseRoute();
  const createSavingsGoal = useCreateSavingsGoal();
  const currentEmail = useCurrentEmail();

  const handleSave = async (data: SavingsGoalFormData) => {
    if (!currentEmail) return;
    try {
      await createSavingsGoal.mutateAsync({
        userEmail: currentEmail,
        title: data.title,
        targetAmount: data.targetAmount,
        currentAmount: data.currentAmount,
        deadline: data.deadline || undefined,
        currency: data.currency,
        icon: data.icon,
      });
      toast({
        title: "Savings goal added",
        description: "Your savings goal has been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add savings goal",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while saving the savings goal.",
      });
      throw error;
    }
  };

  return (
    <FinanceDialog
      open={true}
      defaultTab="savings"
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      savingsProps={{ onSave: handleSave }}
    />
  );
}
