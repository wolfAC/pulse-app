"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect, useState } from "react";
import { setLoading } from "@/store/slices/app";
import { FinanceDialog } from "@/features/finance/components/finance-dialog";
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
  };

  const [activeTab, setActiveTab] = useState<"budget" | "savings" | "transaction">("transaction");

  return (
    <FinanceDialog
      open={true}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenChange={(open) => {
        if (!open) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      transactionProps={{
        onSave: handleSave,
      }}
    />
  );
}
