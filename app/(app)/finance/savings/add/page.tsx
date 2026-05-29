"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { setLoading } from "@/store/slices/app";
import { SavingsGoalDialog } from "@/features/finance/components/saving-dialog";

export default function AddSavingsGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  return (
    <SavingsGoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace("/finance");
      }}
    />
  );
}
