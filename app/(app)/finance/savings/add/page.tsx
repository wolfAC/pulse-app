"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { SavingsGoalFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useAppContext } from "@/contexts/app-context";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function AddSavingsGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: SavingsGoalFormData) => {
    if (!currentEmail) return;
    try {
      await goalsRepo.createSavingsGoal({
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
          dispatch(setLoading(false));
          router.back();
        }
      }}
      savingsProps={{ onSave: handleSave }}
    />
  );
}
