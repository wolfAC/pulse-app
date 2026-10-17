"use client";
import { useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useCreateMedicine } from "@/features/health/hooks/mutations";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { toast } from "@/hooks/use-toast";

export default function AddMedicinePage() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const createMedicine = useCreateMedicine();
  const [open, setOpen] = useState(true);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail || tab !== "medicine") return;
    if (!data.medName.trim() || !data.medDose.trim()) return;
    try {
      await createMedicine.mutateAsync({
        userEmail: currentEmail,
        name: data.medName.trim(),
        dose: data.medDose.trim(),
        unit: data.medUnit,
        frequency: data.medFrequency,
        notes: data.notes.trim() || undefined,
      });
      toast({ title: "Medicine added", description: "Your medicine has been added to your list." });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to add medicine", description: error instanceof Error ? error.message : "Could not add the medicine. Please try again." });
      throw error;
    }
  };

  return (
    <HealthDialog
      open={open}
      onOpenChange={(isOpen) => { setOpen(isOpen); if (!isOpen) router.back(); }}
      defaultTab="medicine"
      onSave={handleSave}
    />
  );
}
