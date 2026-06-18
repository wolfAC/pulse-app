"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import type { Goal } from "@/features/goals/types";
import { useAppContext } from "@/contexts/app-context";

export default function AddGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!currentEmail) return;

    await goalsRepo.createGoal({
      userEmail: currentEmail,
      title: goalData.title || "",
      description: goalData.description || "",
      priority: goalData.priority || "medium",
      status: goalData.status || "active",
      dueDate: goalData.dueDate || "",
      milestones: goalData.milestones ?? [],
      tasks: goalData.tasks ?? [],
      progress: goalData.progress ?? 0,
    });
    setOpen(false);
  };

  return (
    <GoalDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      goal={null}
      onSave={handleSave}
    />
  );
}
