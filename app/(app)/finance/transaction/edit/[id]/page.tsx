"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useTransaction } from "@/features/finance/hooks/useTransactions";
import { TransactionFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditTransactionPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const id = useEditParam() ?? "";
  const { transaction, isLoading: isFetching } = useTransaction(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: TransactionFormData) => {
    if (!transaction) return;
    try {
      await transactionsRepo.update(transaction.id, {
        ...transaction,
        type: data.type,
        amount: data.amount,
        category: data.category,
        note: data.note,
        counterParty: data.counterParty,
        transactionDate: new Date(data.date).toISOString(),
      });
      toast({
        title: "Transaction updated",
        description: "Your changes have been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update transaction",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while updating the transaction.",
      });
      throw error;
    }
  };

  if (!transaction || isFetching) return null;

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
      transactionProps={{ transaction, onSave: handleSave }}
    />
  );
}
