"use client";

import { BudgetDialog } from "@/components/finance/budget-dialog";
import type { RootState } from "@/store/index";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setLoading } from "@/store/slices/app";

export default function EditBudgetPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const budget = useSelector((state: RootState) =>
    state.finance.budgets.find((b) => b.id === id),
  );

  if (!budget) return null;

  return (
    <BudgetDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/finance');
      }}
      editingBudgetId={id}
    />
  );
}
