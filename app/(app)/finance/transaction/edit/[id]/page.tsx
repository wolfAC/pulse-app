"use client";

import {
  TransactionDialog,
  TransactionFormData,
} from "@/components/finance/transactions-dialog";
import { useTransaction } from "@/hooks/useTransactions";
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
    const transactionId = transaction.id;

    await transactionsRepo.update(transactionId, {
      ...transaction,
      type: data.type,
      amount: data.amount,
      category: data.category,
      note: data.note,
      counterParty: data.counterParty,
      transactionDate: new Date(data.date).toISOString(),
    });
    router.replace("/finance");
  };

  if (!transaction || isFetching) return null;

  return (
    <TransactionDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace("/finance");
      }}
      transaction={transaction}
      onSave={handleSave}
    />
  );
}
