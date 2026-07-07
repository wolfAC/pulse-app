"use client";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useAppContext } from "@/contexts/app-context";
import { healthRepo } from "@/repositories/healthRepo";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { metricTypes } from "@/features/health/constants";
import { useToast } from "@/hooks/use-toast";

export default function EditWorkoutPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    try {
      if (tab === "workout") {
        if (!id) return;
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
      } else if (tab === "metric") {
        if (!currentEmail || !data.metricValue) return;
        const config = metricTypes.find((m) => m.type === data.metricType)!;
        const { isDuplicate } = await healthRepo.createEntry({
          userEmail: currentEmail,
          type: data.metricType,
          value: parseFloat(data.metricValue),
          unit: config.unit,
          notes: data.notes || undefined,
          createdAt: new Date(data.date).getTime(),
        });
        if (isDuplicate) {
          toast({ variant: "default", title: "Record Updated", description: "A vital for this date and type already existed and was updated." });
        } else {
          toast({ title: "Vital logged", description: "Your vital reading has been saved." });
        }
      } else {
        if (!currentEmail || !data.medName.trim() || !data.medDose.trim()) return;
        await healthRepo.createMedicine({
          userEmail: currentEmail,
          name: data.medName.trim(),
          dose: data.medDose.trim(),
          unit: data.medUnit,
          frequency: data.medFrequency,
          notes: data.notes.trim() || undefined,
        });
        toast({ title: "Medicine added", description: "Your medicine has been added to your list." });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to save",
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
