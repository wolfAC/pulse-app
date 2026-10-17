"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HabitDialog } from "@/features/habits/components/habit-dialog";
import { useAddHabit } from "@/features/habits/hooks/mutations";
import type { HabitInput } from "@/features/habits/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";

export default function AddHabitPage() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const addHabit = useAddHabit();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  const handleSave = async (habitData: HabitInput) => {
    if (!currentEmail) {
      console.error("[AddHabitPage] No currentEmail found");
      return;
    }

    try {
      await addHabit.mutateAsync({ ...habitData, userEmail: currentEmail });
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
