"use client";

import { SavingsGoalDialog } from "@/components/finance/saving-dialog";
import type { RootState } from "@/store/index";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setLoading } from "@/store/slices/app";

export default function EditSavingsGoalModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const goal = useSelector((state: RootState) =>
    state.finance.savingsGoals.find((g) => g.id === id),
  );

  if (!goal) return null;

  return (
    <SavingsGoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/finance');
      }}
      editingGoalId={id}
    />
  );
}
