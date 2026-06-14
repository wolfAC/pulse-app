"use client";

import { useParams, useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useAppContext } from "@/contexts/app-context";
import { healthRepo } from "@/repositories/healthRepo";
import { HealthFormData, HealthTab } from "@/features/health/types";

export default function EditMedicinePage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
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
