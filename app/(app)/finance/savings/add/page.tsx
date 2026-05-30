"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { setLoading } from "@/store/slices/app";
import { SavingsGoalDialog } from "@/features/finance/components/saving-dialog";
import { SavingsGoalFormData } from "@/features/finance/types";
import { useAppContext } from "@/contexts/app-context";
import { goalsRepo } from "@/repositories/goalsRepo";

export default function AddSavingsGoalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: SavingsGoalFormData) => {
    if (!currentEmail) return;
    await goalsRepo.createSavingsGoal({
      userEmail: currentEmail,
      title: data.title,
      targetAmount: data.targetAmount,
      currentAmount: data.currentAmount,
      deadline: data.deadline || undefined,
      currency: data.currency,
      icon: data.icon,
    });
    router.back();
  };

  return (
    <SavingsGoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      onSave={handleSave}
    />
  );
}
