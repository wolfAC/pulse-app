"use client";
import { useRouter, useParams } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import type { Goal } from "@/features/goals/types";
import { useGoal } from "@/features/goals/hooks/useGoals";
import { toast } from "@/hooks/use-toast";

export default function EditGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { goal, isLoading: isFetching } = useGoal(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!goal) return;
    try {
      await goalsRepo.updateGoal(goal.id, goalData);
      toast({
        title: "Goal updated",
        description: "Your goal has been updated successfully.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update goal",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while updating your goal.",
      });
      throw error;
    }
  };

  if (!goal || isFetching) return null;

  return (
    <GoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      goal={goal as Goal}
      onSave={handleSave}
    />
  );
}
