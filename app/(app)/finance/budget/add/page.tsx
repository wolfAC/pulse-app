"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { setLoading } from "@/store/slices/app";
import { BudgetDialog } from "@/features/finance/components/budget-dialog";

export default function AddBudgetPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  return (
    <BudgetDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/finance');
      }}
    />
  );
}
