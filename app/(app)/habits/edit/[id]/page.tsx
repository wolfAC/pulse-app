"use client";

import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { HabitDialog } from "@/features/habits/components/habit-dialog";
import { useHabit } from "@/features/habits/hooks/queries";
import { useUpdateHabit } from "@/features/habits/hooks/mutations";
import type { HabitInput } from "@/features/habits/types";
import { useToast } from "@/hooks/use-toast";

export default function EditHabitPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const { toast } = useToast();
  const { habit, isLoading } = useHabit(id);
  const updateHabit = useUpdateHabit();

  const handleSave = async (habitData: HabitInput) => {
    if (!habit) return;
    try {
      await updateHabit.mutateAsync({ id: habit.id, changes: habitData });
      toast({
        title: "Habit Updated",
        description: "Your habit has been updated successfully.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update habit",
      });
      throw error;
    }
  };

  if (isLoading) return null;

  return (
    <HabitDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      habit={habit}
      onSave={handleSave}
    />
  );
}
