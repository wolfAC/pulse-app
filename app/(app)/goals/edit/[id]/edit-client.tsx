"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { useDeleteGoal, useUpdateGoal } from "@/features/goals/hooks/mutations";
import type { Goal } from "@/features/goals/types";
import { useGoal } from "@/features/goals/hooks/queries";
import { toast } from "@/hooks/use-toast";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditGoalPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const { goal, isLoading: isFetching } = useGoal(id);
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();
  const [open, setOpen] = useState(true);
  // A goal deleted here is gone on purpose: no "not found" for it.
  const deleted = useRef(false);

  // If the id doesn't resolve to a real record (e.g. deleted from another
  // device), let the user know instead of leaving a blank screen. Guarded on
  // `id` and `isFetching` so this never fires during the initial loading tick.
  useEffect(() => {
    if (!id || isFetching || goal || deleted.current) return;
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

  const handleDelete = async () => {
    if (!goal) return;
    deleted.current = true;
    try {
      await deleteGoal.mutateAsync(goal.id);
      toast({ title: "Goal deleted", description: "Your goal has been deleted successfully." });
      router.back();
    } catch (error) {
      deleted.current = false;
      toast({
        variant: "destructive",
        title: "Failed to delete goal",
        description: error instanceof Error ? error.message : "Something went wrong while deleting your goal.",
      });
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
      onDelete={handleDelete}
    />
  );
}
