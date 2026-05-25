"use client";
import { useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";

export default function AddEntryModal() {
  const router = useRouter();
  return (
    <HealthDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/health');
      }}
    />
  );
}
