"use client";

import { MedicineDialog } from "@/components/health/medicine-dialog";
import { useRouter } from "next/navigation";

export default function MedicineAddPage() {
  const router = useRouter();
  return (
    <MedicineDialog open onOpenChange={(open) => !open && router.back()} />
  );
}
