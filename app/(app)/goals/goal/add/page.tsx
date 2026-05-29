"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import type { Goal } from "@/features/goals/types";
import { useAppContext } from "@/contexts/app-context";

export default function AddGoalModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!currentEmail) return;
    await goalsRepo.createHabitGoal({
      userEmail: currentEmail,
      title: goalData.title || "",
      description: goalData.description || "",
      progress: 0,
      priority: goalData.priority || "medium",
      status: "active",
      dueDate: goalData.dueDate || "",
      milestones: [],
      tasks: [],
    });
    router.replace("/goals");
  };

  return (
    <GoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace("/goals");
      }}
      goal={null}
      onSave={handleSave}
    />
  );
}
