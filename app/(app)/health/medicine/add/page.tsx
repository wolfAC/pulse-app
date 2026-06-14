"use client";
import { useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useAppContext } from "@/contexts/app-context";
import { healthRepo } from "@/repositories/healthRepo";
import { HealthFormData, HealthTab } from "@/features/health/types";

export default function AddMedicinePage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const [open, setOpen] = useState(true);

  useEffect(() => { dispatch(setLoading(false)); }, [dispatch]);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail || tab !== "medicine") return;
    if (!data.medName.trim() || !data.medDose.trim()) return;
    await healthRepo.createMedicine({
      userEmail: currentEmail,
      name: data.medName.trim(),
      dose: data.medDose.trim(),
      unit: data.medUnit,
      frequency: data.medFrequency,
      notes: data.notes.trim() || undefined,
    });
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
