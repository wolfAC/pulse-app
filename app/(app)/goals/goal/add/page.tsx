"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { GoalDialog } from "@/features/goals/components/goal-dialog";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import type { Goal } from "@/features/goals/types";
import { useAppContext } from "@/contexts/app-context";
import { useToast } from "@/hooks/use-toast";

export default function AddGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (goalData: Partial<Goal>) => {
    if (!currentEmail) return;

    const isHabit = goalData.type === "habit";
    let result;

    if (isHabit) {
      result = await goalsRepo.createHabitGoal({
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
    } else {
      result = await goalsRepo.createSavingsGoal({
        userEmail: currentEmail,
        title: goalData.title || "",
        targetAmount: 0,
        currentAmount: 0,
        deadline: goalData.dueDate || "",
        icon: "target",
        currency: "INR",
      });
    }

    if (result.isDuplicate) {
      toast({
        variant: "default",
        title: "Record Updated",
        description: `A ${isHabit ? "habit" : "savings goal"} with this title already existed and was updated.`,
      });
    }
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
