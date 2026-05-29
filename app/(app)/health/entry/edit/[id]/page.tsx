"use client";

import { useParams, useRouter } from "next/navigation";
import { HealthDialog } from "@/features/health/components/health-dialog";

export default function EditEntryPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  return (
    <HealthDialog
      open={true}
      medicineId={id}
      onOpenChange={(open) => {
        if (!open) router.replace('/health');
      }}
    />
  );
}
