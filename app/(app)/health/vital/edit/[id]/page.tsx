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
import { useToast } from "@/hooks/use-toast";

export default function EditVitalPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: HealthFormData, tab: HealthTab) => {
    if (!currentEmail || tab !== "metric" || !id) return;
    const config = metricTypes.find((m) => m.type === data.metricType)!;
    try {
      await healthRepo.updateEntry(id, {
        type: data.metricType,
        value: parseFloat(data.metricValue),
        unit: config.unit,
        notes: data.notes || undefined,
        createdAt: new Date(data.date).getTime(),
      });
      toast({ title: "Vital updated", description: "Your changes have been saved." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update vital",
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
        if (!isOpen) router.back();
      }}
      onSave={handleSave}
    />
  );
}
