"use client";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { setLoading } from "@/store/slices/app";
import { TransactionDialog } from "@/features/finance/components/transactions-dialog";

export default function AddTransactionModal() {
  const router = useRouter();
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  return (
    <TransactionDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace('/finance');
      }}
    />
  );
}
