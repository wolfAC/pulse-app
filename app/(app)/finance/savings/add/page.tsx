"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { setLoading } from "@/store/slices/app";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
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
  };

  const [activeTab, setActiveTab] = useState<"budget" | "savings" | "transaction">("savings");

  return (
    <FinanceDialog
      open={true}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      savingsProps={{
        onSave: handleSave,
      }}
    />
  );
}
