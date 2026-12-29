"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { useEditParam } from "@/hooks/useEditParam";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useMedicine } from "@/features/health/hooks/queries";
import { useCreateHealthEntry, useCreateWorkout, useUpdateMedicine, useDeleteMedicine } from "@/features/health/hooks/mutations";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { metricTypes } from "@/features/health/constants";
import { toast } from "@/hooks/use-toast";

export default function EditMedicinePage() {
  const close = useCloseRoute();
  const id = useEditParam() ?? "";
  const currentEmail = useCurrentEmail();
  const [open, setOpen] = useState(true);
  const { isLoading } = useMedicine(id);
  const updateMedicine = useUpdateMedicine();
  const createEntry = useCreateHealthEntry();
  const createWorkout = useCreateWorkout();

  const deleteRecord = useDeleteMedicine();

  if (isLoading) return null;

  const handleDelete = async () => {
    if (!id) return;
    try {
      await deleteRecord.mutateAsync(id);
      toast({ title: "Medicine deleted", description: "The medicine has been removed from your list." });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to delete medicine", description: error instanceof Error ? error.message : "Please try again." });
      throw error;
    }
  };

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail) return;
    try {
      if (tab === "medicine") {
        if (!id) return;
        await updateMedicine.mutateAsync({
          id,
          updates: {
            name: data.medName.trim(),
            dose: data.medDose.trim(),
            unit: data.medUnit,
            frequency: data.medFrequency,
            notes: data.notes.trim() || undefined,
          },
        });
        toast({ title: "Medicine updated", description: "Your changes have been saved." });
      } else if (tab === "metric") {
        if (!data.metricValue) return;
        const config = metricTypes.find((m) => m.type === data.metricType)!;
        const { isDuplicate } = await createEntry.mutateAsync({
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
        const { isDuplicate } = await createWorkout.mutateAsync({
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
        if (!isOpen) close();
      }}
      onSave={handleSave}
      onDelete={handleDelete}
    />
  );
}
