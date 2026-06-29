"use client";

import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { HabitDialog } from "@/features/habits/components/habit-dialog";
import { habitsRepo } from "@/repositories/habitsRepo";
import { setLoading } from "@/store/slices/app";
import type { HabitInput } from "@/features/habits/types";
import { Habit } from "@/features/habits/types";
import { useToast } from "@/hooks/use-toast";

export default function EditHabitPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const id = useEditParam() ?? "";
  const { toast } = useToast();
  const [habit, setHabit] = useState<Habit | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));

    const fetchHabit = async () => {
      try {
        const data = await habitsRepo.getById(id);
        setHabit(data || null);
      } catch (error) {
        console.error("Failed to fetch habit:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) fetchHabit();
  }, [id, dispatch]);

  const handleSave = async (habitData: HabitInput) => {
    if (!habit) return;
    try {
      await habitsRepo.update(habit.id, habitData);
      toast({
        title: "Habit Updated",
        description: "Your habit has been updated successfully.",
      });
      router.back();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update habit",
      });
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
