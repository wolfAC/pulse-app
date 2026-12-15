"use client";

import { FinanceDialog } from "@/features/finance/components/finance-dialog";
import { TransactionFormData } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAddTransaction } from "@/features/finance/hooks/mutations";
import { useRouter } from "next/navigation";


export default function AddTransactionPage() {
  const router = useRouter();
  const addTransaction = useAddTransaction();
  const currentEmail = useCurrentEmail();

  const handleSave = async (data: TransactionFormData) => {
    if (!currentEmail) return;
    try {
      await addTransaction.mutateAsync({
        userEmail: currentEmail,
        type: data.type,
        amount: data.amount,
        category: data.category,
        note: data.note || undefined,
        counterParty: data.counterParty || undefined,
        source: "manual",
        loanId: data.loanId,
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
          router.back();
        }
      }}
      transactionProps={{ onSave: handleSave }}
    />
  );
}
