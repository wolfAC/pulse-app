"use client";

import { useParams, useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { Spinner } from "@/components/ui/spinner";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useAppContext } from "@/contexts/app-context";
import { healthRepo } from "@/repositories/healthRepo";
import { HealthFormData, HealthTab } from "@/features/health/types";
import { HealthMedicine } from "@/db/types";

export default function EditEntryPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const [open, setOpen] = useState(true);
  const [medicine, setMedicine] = useState<HealthMedicine | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));

    const fetchMedicine = async () => {
      try {
        const data = await healthRepo.getMedicineById(id!);
        setMedicine(data || null);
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

    if (tab === "medicine") {
      if (!id) return;
      await healthRepo.updateMedicine(id, {
        name: data.medName.trim(),
        dose: data.medDose.trim(),
        unit: data.medUnit,
        frequency: data.medFrequency,
        notes: data.notes.trim() || undefined,
      });
    } else {
      // For metrics and workouts, we typically don't edit them via the HealthDialog's "Edit"
      // which is primarily geared towards medicines in this specific implementation
      // (as seen in HealthDialogInner's isEdit logic).
      // But we'll provide a basic implementation or a warning.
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
