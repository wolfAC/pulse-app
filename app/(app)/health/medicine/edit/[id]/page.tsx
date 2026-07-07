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
import { toast } from "@/hooks/use-toast";

export default function EditMedicinePage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const [open, setOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));

    const fetchMedicine = async () => {
      try {
        await healthRepo.getMedicineById(id!);
      } catch (error) {
        console.error("Failed to fetch medicine:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) fetchMedicine();
  }, [id, dispatch]);

  if (isLoading) return null;

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail) return;

    try {
      if (tab === "medicine") {
        if (!id) return;
        await healthRepo.updateMedicine(id, {
          name: data.medName.trim(),
          dose: data.medDose.trim(),
          unit: data.medUnit,
          frequency: data.medFrequency,
          notes: data.notes.trim() || undefined,
        });
        toast({ title: "Medicine updated", description: "Your changes have been saved." });
      } else if (tab === "metric") {
        if (!data.metricValue) return;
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
        } else {
          toast({ title: "Workout logged", description: "Your workout has been saved." });
        }
      }
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error instanceof Error ? error.message : "Could not save your entry. Please try again." });
      throw error;
    }
  };

  return (
    <HealthDialog
      open={open}
      medicineId={id}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.back();
      }}
      onSave={handleSave}
    />
  );
}
