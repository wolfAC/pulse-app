"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { useTransaction } from "@/features/finance/hooks/queries";
import { TransactionFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useUpdateTransaction, useDeleteTransaction } from "@/features/finance/hooks/mutations";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";

export default function EditTransactionPage() {
  const router = useRouter();
  const close = useCloseRoute();
  const updateTransaction = useUpdateTransaction();
  const id = useEditParam() ?? "";
  const { transaction, isLoading: isFetching } = useTransaction(id);

  const deleteTransaction = useDeleteTransaction();

  const handleDelete = async () => {
    try {
      await deleteTransaction.mutateAsync(transaction!.id);
      toast({ title: "Transaction deleted" });
      close();
    } catch (error) {
      toast({ variant: "destructive", title: "Could not delete the transaction", description: error instanceof Error ? error.message : "Something went wrong." });
    }
  };

  const handleSave = async (data: TransactionFormData) => {
    if (!transaction) return;
    try {
      await updateTransaction.mutateAsync({
        id: transaction.id,
        updates: {
          ...transaction,
          type: data.type,
          amount: data.amount,
          category: data.category,
          note: data.note,
          counterParty: data.counterParty,
          loanId: data.loanId,
          transactionDate: new Date(data.date).toISOString(),
        },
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
      onDelete={() => void handleDelete()}
      onSplit={() => router.replace(`/finance/transaction/split/${transaction.id}`)}
      defaultTab="transaction"
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      transactionProps={{ transaction, onSave: handleSave }}
    />
  );
}
