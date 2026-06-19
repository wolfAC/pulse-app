"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { TransactionFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useAppContext } from "@/contexts/app-context";
import { financeService } from "@/services/financeService";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function AddTransactionPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: TransactionFormData) => {
    if (!currentEmail) return;
    try {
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
      toast({
        title: "Transaction added",
        description: "Your transaction has been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add transaction",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while saving the transaction.",
      });
      throw error;
    }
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
