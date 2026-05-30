"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { setLoading } from "@/store/slices/app";
import { BudgetDialog } from "@/features/finance/components/budget-dialog";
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
    router.back();
  };

  return (
    <BudgetDialog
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
