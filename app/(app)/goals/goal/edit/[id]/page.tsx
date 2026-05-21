"use client";
import { useRouter, useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { GoalDialog } from "@/components/goals/goal-dialog";
import { updateGoal } from "@/store/slices/goals";
import { setLoading } from "@/store/slices/app";
import type { Goal } from "@/lib/types/goal";
import type { RootState } from "@/store/index";

export default function EditGoalModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const goal = useSelector((state: RootState) =>
    state.goals.goals.find((g) => g.id === id),
  );

  const handleSave = (goalData: Partial<Goal>) => {
    if (!goal) return;
    dispatch(updateGoal({ ...goal, ...goalData }));
    router.replace("/goals");
  };

  if (!goal) return null;

  return (
    <GoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/goals');
      }}
      goal={goal}
      onSave={handleSave}
    />
  );
}
