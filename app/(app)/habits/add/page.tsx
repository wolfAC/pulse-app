"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { HabitDialog } from "@/features/habits/components/habit-dialog";
import { habitsRepo } from "@/repositories/habitsRepo";
import { setLoading } from "@/store/slices/app";
import type { HabitInput } from "@/features/habits/types";
import { useAppContext } from "@/contexts/app-context";
import { useToast } from "@/hooks/use-toast";

export default function AddHabitPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (habitData: HabitInput) => {
    console.log("[AddHabitPage] handleSave triggered", { currentEmail, habitData });
    if (!currentEmail) {
      console.error("[AddHabitPage] No currentEmail found");
      return;
    }

    try {
      const result = await habitsRepo.add(habitData);
      console.log("[AddHabitPage] Habit added successfully:", result);
      toast({
        title: "Habit Created",
        description: "Your new habit has been added successfully.",
      });
      setOpen(false);
      router.back();
    } catch (error) {
      console.error("[AddHabitPage] Error adding habit:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create habit",
      });
    }
  };

  return (
    <HabitDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      habit={null}
      onSave={handleSave}
    />
  );
}
