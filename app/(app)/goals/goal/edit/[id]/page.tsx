"use client";
import { useRouter, useParams } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import type { Goal } from "@/features/goals/types";
import { useHabitGoal } from "@/features/goals/hooks/useGoals";

export default function EditGoalModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { goal, isLoading: isFetching } = useHabitGoal(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!goal) return;
    await goalsRepo.updateHabitGoal(goal.id, goalData);
    router.replace("/goals");
  };

  if (!goal || isFetching) return null;

  return (
    <GoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace("/goals");
      }}
      goal={goal}
      onSave={handleSave}
    />
  );
}
