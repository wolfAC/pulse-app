"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { useEditParam } from "@/hooks/useEditParam";
import { HabitDialog } from "@/features/habits/components/habit-dialog";
import { useHabit } from "@/features/habits/hooks/queries";
import { useDeleteHabit, useUpdateHabit } from "@/features/habits/hooks/mutations";
import type { HabitInput } from "@/features/habits/types";
import { useToast } from "@/hooks/use-toast";

export default function EditHabitPage() {
  const close = useCloseRoute();
  const id = useEditParam() ?? "";
  const { toast } = useToast();
  const { habit, isLoading } = useHabit(id);
  const updateHabit = useUpdateHabit();
  const deleteHabit = useDeleteHabit();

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

  const handleDelete = async () => {
    if (!habit) return;
    try {
      await deleteHabit.mutateAsync(habit.id);
      toast({ title: "Habit deleted", description: "The habit has been removed." });
      close();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete habit",
        description: error instanceof Error ? error.message : "Could not delete the habit.",
      });
    }
  };

  if (isLoading) return null;

  return (
    <HabitDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      habit={habit}
      onSave={handleSave}
      onDelete={handleDelete}
    />
  );
}
