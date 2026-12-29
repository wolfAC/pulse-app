"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useSavingsGoal } from "@/features/goals/hooks/queries";
import { SavingsGoalFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useUpdateSavingsGoal } from "@/features/goals/hooks/mutations";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditSavingsGoalPage() {
  const close = useCloseRoute();
  const updateSavingsGoal = useUpdateSavingsGoal();
  const currentEmail = useCurrentEmail();
  const id = useEditParam() ?? "";
  const { goal, isLoading: isFetching } = useSavingsGoal(id);

  const handleSave = async (data: SavingsGoalFormData) => {
    if (!goal || !currentEmail) return;
    try {
      await updateSavingsGoal.mutateAsync({
        id: goal.id,
        updates: {
          title: data.title,
          targetAmount: data.targetAmount,
          currentAmount: data.currentAmount,
          deadline: data.deadline || undefined,
          currency: data.currency,
          icon: data.icon,
        },
      });
      toast({
        title: "Savings goal updated",
        description: "Your changes have been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update savings goal",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while updating the savings goal.",
      });
      throw error;
    }
  };

  if (!goal || isFetching) return null;

  return (
    <FinanceDialog
      open={true}
      defaultTab="savings"
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      savingsProps={{ editingGoalId: id, onSave: handleSave }}
    />
  );
}
