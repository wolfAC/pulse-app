"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useSavingsGoal } from "@/features/goals/hooks/useGoals";
import { SavingsGoalFormData } from "@/features/finance/types";
import { useAppContext } from "@/contexts/app-context";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditSavingsGoalModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { id } = useParams<{ id: string }>();
  const { goal, isLoading: isFetching } = useSavingsGoal(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: SavingsGoalFormData) => {
    if (!goal || !currentEmail) return;
    await goalsRepo.updateSavingsGoal(goal.id, {
      title: data.title,
      targetAmount: data.targetAmount,
      currentAmount: data.currentAmount,
      deadline: data.deadline || undefined,
      currency: data.currency,
      icon: data.icon,
    });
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
