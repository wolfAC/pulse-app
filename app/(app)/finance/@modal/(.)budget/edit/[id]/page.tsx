"use client";

import { BudgetDialog } from "@/features/finance/components/budget-dialog";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useBudget } from "@/features/finance/hooks/useBudgets";

export default function EditBudgetModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { budget, isLoading: isFetching } = useBudget(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  if (!budget || isFetching) return null;

  return (
    <BudgetDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      budget={budget}
      editingBudgetId={id}
    />
  );
}
