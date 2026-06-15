"use client";
import { useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useAppContext } from "@/contexts/app-context";
import { healthRepo } from "@/repositories/healthRepo";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { useToast } from "@/hooks/use-toast";

export default function AddWorkoutPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  useEffect(() => { dispatch(setLoading(false)); }, [dispatch]);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail || tab !== "workout") return;
    if (!data.workoutName || !data.workoutDuration || !data.workoutCalories) return;
    const { isDuplicate } = await healthRepo.createWorkout({
      userEmail: currentEmail,
      type: data.workoutType,
      name: data.workoutName,
      duration: parseInt(data.workoutDuration),
      caloriesBurned: parseInt(data.workoutCalories),
      distance: data.workoutDistance ? parseFloat(data.workoutDistance) : undefined,
      notes: data.notes || undefined,
      createdAt: new Date(data.date).getTime(),
    });
    if (isDuplicate) {
      toast({ variant: "default", title: "Record Updated", description: "A workout with this name on this date already existed and was updated." });
    }
  };

  return (
    <HealthDialog
      open={open}
      onOpenChange={(isOpen) => { setOpen(isOpen); if (!isOpen) router.back(); }}
      defaultTab="workout"
      onSave={handleSave}
    />
  );
}
