"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { setLoading } from "@/store/slices/app";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { BudgetFormData } from "@/features/finance/types";
import { useAppContext } from "@/contexts/app-context";
import { budgetsRepo } from "@/repositories/budgetsRepo";

export default function AddBudgetPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: BudgetFormData) => {
    if (!currentEmail) return;

    await budgetsRepo.create({
      ...data,
      userEmail: currentEmail,
    });
  };

  const [activeTab, setActiveTab] = useState<"budget" | "savings" | "transaction">("budget");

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
      budgetProps={{
        onSave: handleSave,
      }}
    />
  );
}
