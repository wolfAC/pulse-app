"use client";

import { SavingsGoalDialog } from "@/features/finance/components/saving-dialog";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { useSavingsGoal } from "@/features/goals/hooks/useGoals";

export default function EditSavingsGoalModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { goal, isLoading: isFetching } = useSavingsGoal(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  if (!goal || isFetching) return null;

  return (
    <SavingsGoalDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      editingGoalId={id}
    />
  );
}
