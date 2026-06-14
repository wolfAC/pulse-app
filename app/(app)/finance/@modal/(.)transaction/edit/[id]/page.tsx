"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useTransaction } from "@/features/finance/hooks/useTransactions";
import { TransactionFormData } from "@/features/finance/types";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDispatch } from "react-redux";

export default function EditTransactionModal() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useParams<{ id: string }>();
  const { transaction, isLoading: isFetching } = useTransaction(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (data: TransactionFormData) => {
    if (!transaction) return;
    await transactionsRepo.update(transaction.id, {
      ...transaction,
      type: data.type,
      amount: data.amount,
      category: data.category,
      note: data.note,
      counterParty: data.counterParty,
      transactionDate: new Date(data.date).toISOString(),
    });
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
