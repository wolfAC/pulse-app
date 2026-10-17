"use client";
import { useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useCreateHealthEntry } from "@/features/health/hooks/mutations";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { metricTypes } from "@/features/health/constants";
import { useToast } from "@/hooks/use-toast";

export default function AddVitalPage() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const createEntry = useCreateHealthEntry();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail || tab !== "metric" || !data.metricValue) return;
    const config = metricTypes.find((m) => m.type === data.metricType)!;
    try {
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
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to log vital", description: error instanceof Error ? error.message : "Could not save your vital reading. Please try again." });
      throw error;
    }
  };

  return (
    <HealthDialog
      open={open}
      onOpenChange={(isOpen) => { setOpen(isOpen); if (!isOpen) router.back(); }}
      defaultTab="metric"
      onSave={handleSave}
    />
  );
}
