"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { BudgetFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useAppContext } from "@/contexts/app-context";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function AddBudgetPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: BudgetFormData) => {
    if (!currentEmail) return;
    try {
      await budgetsRepo.create({ ...data, userEmail: currentEmail });
      toast({
        title: "Budget added",
        description: "Your budget has been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add budget",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while saving the budget.",
      });
      throw error;
    }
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
