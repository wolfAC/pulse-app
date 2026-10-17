"use client";

import { useParams, useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useMedicine } from "@/features/health/hooks/queries";
import { useUpdateMedicine } from "@/features/health/hooks/mutations";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { toast } from "@/hooks/use-toast";

export default function EditMedicinePage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const currentEmail = useCurrentEmail();
  const [open, setOpen] = useState(true);
  const { isLoading } = useMedicine(id);
  const updateMedicine = useUpdateMedicine();

  if (isLoading) return null;

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail) return;

    if (tab === "medicine") {
      if (!id) return;
      try {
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
      } catch (error) {
        toast({ variant: "destructive", title: "Failed to update medicine", description: error instanceof Error ? error.message : "Could not save your changes. Please try again." });
        throw error;
      }
    } else {
      console.warn("Editing metrics/workouts is not yet fully supported in the dialog.");
      return;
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
