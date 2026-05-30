"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { setLoading } from "@/store/slices/app";
import { TransactionDialog } from "@/features/finance/components/transactions-dialog";
import { TransactionFormData } from "@/features/finance/types";
import { useAppContext } from "@/contexts/app-context";
import { financeService } from "@/services/financeService";

export default function AddTransactionPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: TransactionFormData) => {
    if (!currentEmail) return;
    await financeService.addTransaction({
      userEmail: currentEmail,
      type: data.type,
      amount: data.amount,
      category: data.category,
      note: data.note || undefined,
      counterParty: data.counterParty || undefined,
      source: "manual",
      transactionDate: new Date(data.date).toISOString(),
    });
    router.back();
  };

  return (
    <TransactionDialog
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
