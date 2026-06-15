"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { TransactionFormData } from "@/features/finance/types";
import { useAppContext } from "@/contexts/app-context";
import { financeService } from "@/services/financeService";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function AddTransactionModal() {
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
  };

  return (
    <FinanceDialog
      open={true}
      defaultTab="transaction"
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      transactionProps={{ onSave: handleSave }}
    />
  );
}
