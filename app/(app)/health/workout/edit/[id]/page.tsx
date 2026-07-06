"use client";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { healthRepo } from "@/repositories/healthRepo";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { useToast } from "@/hooks/use-toast";

export default function EditWorkoutPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const dispatch = useDispatch();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (tab !== "workout" || !id) return;
    try {
      await healthRepo.updateWorkout(id, {
        type: data.workoutType,
        name: data.workoutName,
        duration: parseInt(data.workoutDuration),
        caloriesBurned: parseInt(data.workoutCalories),
        distance: data.workoutDistance ? parseFloat(data.workoutDistance) : undefined,
        notes: data.notes || undefined,
        createdAt: new Date(data.date).getTime(),
      });
      toast({ title: "Workout updated", description: "Your changes have been saved." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update workout",
        description: error instanceof Error ? error.message : "Could not save your changes. Please try again.",
      });
      throw error;
    }
  };

  return (
    <HealthDialog
      open={open}
      workoutId={id}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      onSave={handleSave}
    />
  );
}
