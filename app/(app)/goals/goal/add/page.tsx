"use client";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { GoalDialog } from "@/components/goals/goal-dialog";
import { addGoal } from "@/store/slices/goals";
import { setLoading } from "@/store/slices/app";
import type { Goal } from "@/lib/types/goal";
import type { RootState } from "@/store/index";

export default function AddGoalModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = (goalData: Partial<Goal>) => {
    dispatch(
      addGoal({
        id: Date.now().toString(),
        userEmail: currentEmail!,
        title: goalData.title || "",
        description: goalData.description || "",
        progress: 0,
        priority: goalData.priority || "medium",
        status: "active",
        dueDate: goalData.dueDate || "",
        milestones: [],
        tasks: [],
        createdAt: +new Date(),
      }),
    );
    router.replace("/goals");
  };

  return (
    <GoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/goals');
      }}
      goal={null}
      onSave={handleSave}
    />
  );
}
