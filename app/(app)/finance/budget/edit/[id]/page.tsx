"use client";

import { BudgetDialog } from "@/features/finance/components/budget-dialog";
import { useBudget } from "@/features/finance/hooks/useBudgets";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditBudgetPage() {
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
        if (!open) router.replace("/finance");
      }}
      budget={budget}
      editingBudgetId={id}
    />
  );
}
