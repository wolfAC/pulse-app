"use client";
import { useCloseRoute } from "@/hooks/use-close-route";
import { useEditParam } from "@/hooks/useEditParam";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useCreateMedicine, useCreateWorkout, useUpdateHealthEntry, useDeleteHealthEntry } from "@/features/health/hooks/mutations";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { metricTypes } from "@/features/health/constants";
import { useToast } from "@/hooks/use-toast";

export default function EditVitalPage() {
  const close = useCloseRoute();
  const id = useEditParam() ?? "";
  const currentEmail = useCurrentEmail();
  const updateEntry = useUpdateHealthEntry();
  const createWorkout = useCreateWorkout();
  const createMedicine = useCreateMedicine();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  const deleteRecord = useDeleteHealthEntry();

  const handleDelete = async () => {
    if (!id) return;
    try {
      await deleteRecord.mutateAsync(id);
      toast({ title: "Entry deleted", description: "The health entry has been removed." });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to delete entry", description: error instanceof Error ? error.message : "Please try again." });
      throw error;
    }
  };

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail) return;
    try {
      if (tab === "metric") {
        if (!id) return;
        const config = metricTypes.find((m) => m.type === data.metricType)!;
        await updateEntry.mutateAsync({
          id,
          updates: {
            type: data.metricType,
            value: parseFloat(data.metricValue),
            unit: config.unit,
            notes: data.notes || undefined,
            createdAt: new Date(data.date).getTime(),
          },
        });
        toast({ title: "Vital updated", description: "Your changes have been saved." });
      } else if (tab === "workout") {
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
      } else {
        if (!data.medName.trim() || !data.medDose.trim()) return;
        await createMedicine.mutateAsync({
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
      entryId={id}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) close();
      }}
      onSave={handleSave}
      onDelete={handleDelete}
    />
  );
}
