"use client";
import { SavingsGoalDialog } from "@/features/finance/components/saving-dialog";
import { useSavingsGoal } from "@/features/goals/hooks/useGoals";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useAppContext } from "@/contexts/app-context";
import { goalsRepo } from "@/repositories/goalsRepo";
import { SavingsGoalFormData } from "@/features/finance/types";

export default function EditSavingsGoalPage() {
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
    router.back();
  };

  if (!goal || isFetching) return null;

  return (
    <SavingsGoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      editingGoalId={id}
      onSave={handleSave}
    />
  );
}
