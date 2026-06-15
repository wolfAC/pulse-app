"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { BudgetFormData } from "@/features/finance/types";
import { useAppContext } from "@/contexts/app-context";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function AddBudgetModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: BudgetFormData) => {
    if (!currentEmail) return;
    await budgetsRepo.create({ ...data, userEmail: currentEmail });
  };

  return (
    <FinanceDialog
      open={true}
      defaultTab="budget"
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      budgetProps={{ onSave: handleSave }}
    />
  );
}
