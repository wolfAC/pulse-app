"use client";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { useGoal } from "@/features/goals/hooks/useGoals";
import type { Goal } from "@/features/goals/types";
import { toast } from "@/hooks/use-toast";
import { useEditParam } from "@/hooks/useEditParam";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";

export default function EditGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const id = useEditParam() ?? "";
  const { goal, isLoading: isFetching } = useGoal(id);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!goal) return;
    try {
      await goalsRepo.updateGoal((goal as Goal).id, goalData);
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
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      goal={goal as Goal}
      onSave={handleSave}
    />
  );
}
