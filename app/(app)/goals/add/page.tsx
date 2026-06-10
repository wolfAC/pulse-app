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

    const result = await goalsRepo.createGoal({
      userEmail: currentEmail,
      title: goalData.title || "",
      description: goalData.description || "",
      priority: goalData.priority || "medium",
      status: "active",
      dueDate: goalData.dueDate || "",
      milestones: [],
      tasks: [],
    });

    if (result.isDuplicate) {
      toast({
        variant: "default",
        title: "Record Updated",
        description: `A goal with this title already existed and was updated.`,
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
