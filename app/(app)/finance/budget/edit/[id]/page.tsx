"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useBudget } from "@/features/finance/hooks/useBudgets";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { BudgetFormData } from "@/features/finance/types";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { Budget } from "@/lib/validation/schemas";

export default function EditBudgetPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { budget, isLoading: isFetching } = useBudget(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: BudgetFormData) => {
    if (!budget) return;
    await budgetsRepo.update(budget.id, data as Partial<Budget>);
  };

  const [activeTab, setActiveTab] = useState<"budget" | "savings" | "transaction">("budget");

  if (!budget || isFetching) return null;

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
        budget: budget,
        editingBudgetId: id,
        onSave: handleSave,
      }}
    />
  );
}
