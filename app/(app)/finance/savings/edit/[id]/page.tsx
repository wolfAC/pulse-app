"use client";
import { SavingsGoalDialog } from "@/features/finance/components/saving-dialog";
import { useSavingsGoal } from "@/features/goals/hooks/useGoals";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditSavingsGoalPage() {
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
        if (!open) router.replace("/finance");
      }}
      editingGoalId={id}
    />
  );
}
