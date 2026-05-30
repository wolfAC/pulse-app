"use client";
import { useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useAppContext } from "@/contexts/app-context";
import { healthRepo } from "@/repositories/healthRepo";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { metricTypes } from "@/features/health/constants";

export default function AddEntryModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail) return;

    if (tab === "metric") {
      if (!data.metricValue) return;
      const config = metricTypes.find((m) => m.type === data.metricType)!;
      await healthRepo.createEntry({
        userEmail: currentEmail,
        type: data.metricType,
        value: parseFloat(data.metricValue),
        unit: config.unit,
        notes: data.notes || undefined,
        createdAt: new Date(data.date).toISOString(),
      });
    } else if (tab === "workout") {
      if (!data.workoutName || !data.workoutDuration || !data.workoutCalories)
        return;
      await healthRepo.createWorkout({
        userEmail: currentEmail,
        type: data.workoutType,
        name: data.workoutName,
        duration: parseInt(data.workoutDuration),
        caloriesBurned: parseInt(data.workoutCalories),
        distance: data.workoutDistance
          ? parseFloat(data.workoutDistance)
          : undefined,
        notes: data.notes || undefined,
        createdAt: new Date(data.date).toISOString(),
      });
    } else if (tab === "medicine") {
      if (!data.medName.trim() || !data.medDose.trim()) return;
      await healthRepo.createMedicine({
        userEmail: currentEmail,
        name: data.medName.trim(),
        dose: data.medDose.trim(),
        unit: data.medUnit,
        frequency: data.medFrequency,
        notes: data.notes.trim() || undefined,
      });
    }
    router.back();
  };

  return (
    <HealthDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.replace('/health');
      }}
      onSave={handleSave}
    />
  );
}
