"use client";
import { useCloseRoute } from "@/hooks/use-close-route";
import { useState } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { useCreateGoal } from "@/features/goals/hooks/mutations";
import type { Goal } from "@/features/goals/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";

export default function AddGoalPage() {
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const createGoal = useCreateGoal();
  const [open, setOpen] = useState(true);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!currentEmail) return;

    try {
      await createGoal.mutateAsync({
        userEmail: currentEmail,
        title: goalData.title || "",
        description: goalData.description || "",
        priority: goalData.priority || "medium",
        status: goalData.status || "active",
        dueDate: goalData.dueDate || "",
        milestones: goalData.milestones ?? [],
        tasks: goalData.tasks ?? [],
        progress: goalData.progress ?? 0,
        context: goalData.context ?? "personal",
      });
      toast({
        title: "Goal added",
        description: "Your goal has been created successfully.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add goal",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while creating your goal.",
      });
      throw error;
    }
  };

  return (
    <GoalDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) close();
      }}
      goal={null}
      onSave={handleSave}
    />
  );
}
