"use client";

import { MedicineDialog } from "@/components/health/medicine-dialog";
import { useRouter } from "next/navigation";

export default function MedicineEditPage({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  return (
    <MedicineDialog
      open
      onOpenChange={(open) => !open && router.back()}
      medicineId={params.id}
    />
  );
}
