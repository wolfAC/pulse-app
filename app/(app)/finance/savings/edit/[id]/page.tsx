"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useSavingsGoal } from "@/features/goals/hooks/useGoals";
import { SavingsGoalFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useAppContext } from "@/contexts/app-context";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditSavingsGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const id = useEditParam() ?? "";
  const { goal, isLoading: isFetching } = useSavingsGoal(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: SavingsGoalFormData) => {
    if (!goal || !currentEmail) return;
    try {
      await goalsRepo.updateSavingsGoal(goal.id, {
        title: data.title,
        targetAmount: data.targetAmount,
        currentAmount: data.currentAmount,
        deadline: data.deadline || undefined,
        currency: data.currency,
        icon: data.icon,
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
          dispatch(setLoading(false));
          router.back();
        }
      }}
      savingsProps={{ editingGoalId: id, onSave: handleSave }}
    />
  );
}
