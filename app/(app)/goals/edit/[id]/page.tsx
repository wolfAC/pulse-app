"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { useUpdateGoal } from "@/features/goals/hooks/mutations";
import type { Goal } from "@/features/goals/types";
import { useGoal } from "@/features/goals/hooks/queries";
import { toast } from "@/hooks/use-toast";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditGoalPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const { goal, isLoading: isFetching } = useGoal(id);
  const updateGoal = useUpdateGoal();
  const [open, setOpen] = useState(true);

  // If the id doesn't resolve to a real record (e.g. deleted from another
  // device), let the user know instead of leaving a blank screen. Guarded on
  // `id` and `isFetching` so this never fires during the initial loading tick.
  useEffect(() => {
    if (!id || isFetching || goal) return;
    toast({
      variant: "destructive",
      title: "Goal not found",
      description: "It may have been deleted.",
    });
    router.back();
  }, [id, isFetching, goal, router]);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!goal) return;
    try {
      await updateGoal.mutateAsync({ id: goal.id, updates: goalData });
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
