"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TransactionDialogProps,
  TransactionFormData,
  TransactionType,
} from "@/features/finance/types";
import type { RootState } from "@/store/index";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  transactionSchema,
  type Transaction as TransactionSchemaType,
} from "@/lib/validation/schemas/finance.schema";
import { isDuplicateTransaction } from "@/lib/validation/duplicate-checks/transaction.validator";
import { useToast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useSelector } from "react-redux";
import { categories } from "../constants";

interface TransactionFinanceFormProps extends Omit<TransactionDialogProps, "open"> {
  onValidityChange?: (state: { isValid: boolean; isSubmitting: boolean }) => void;
}

export function TransactionFinanceForm({
  transaction,
  onSave,
  onOpenChange,
  onValidityChange,
}: TransactionFinanceFormProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const defaultCurrency = useSelector((state: RootState) => state.app.currency);

  const isEditing = !!transaction;

  const {
    control,
    handleSubmit,
    setValue,
    register,
    watch,
    trigger,
    formState: { isValid, isSubmitting },
  } = useForm<TransactionSchemaType>({
    resolver: zodResolver(transactionSchema),
    defaultValues: transaction
      ? {
          type: transaction.type,
          category: transaction.category,
          amount: transaction.amount,
          currency: transaction?.currency || defaultCurrency,
          note: transaction.note ?? "",
          date: new Date(transaction.createdAt).toISOString().split("T")[0],
          counterParty: transaction.counterParty ?? "",
        }
      : {
          type: "expense",
          category: "",
          amount: 0,
          currency: defaultCurrency,
          note: "",
          date: new Date().toISOString().split("T")[0],
          counterParty: "",
        },
    mode: "onChange",
  });

  useEffect(() => {
    trigger();
  }, [trigger]);

  useEffect(() => {
    onValidityChange?.({ isValid, isSubmitting });
  }, [isValid, isSubmitting, onValidityChange]);

  const currentType = watch("type");

  const handleTypeChange = (type: TransactionType) => {
    setValue("type", type);
    setValue("category", "");
  };

  const onSubmit = async (data: TransactionSchemaType) => {
    if (!currentEmail) return;

    if (!isEditing) {
      const isDup = await isDuplicateTransaction(
        data.amount,
        data.date,
        data.counterParty || "unknown",
        data.note || "",
      );
      if (isDup) {
        toast({
          variant: "destructive",
          title: "Duplicate Record",
          description: "This transaction already exists.",
        });
        return;
      }
    }

    if (onSave) {
      await onSave(data as TransactionFormData);
      onOpenChange?.(false);
    }
  };

  return (
    <form
      id="finance-transaction-form"
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5"
    >
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={currentType === "income" ? "default" : "outline"}
          onClick={() => handleTypeChange("income")}
          className="w-full"
          disabled={isEditing}
        >
          <ArrowUpRight className="mr-2 h-4 w-4" />
          Income
        </Button>
        <Button
          type="button"
          variant={currentType === "expense" ? "default" : "outline"}
          onClick={() => handleTypeChange("expense")}
          className="w-full"
          disabled={isEditing}
        >
          <ArrowDownRight className="mr-2 h-4 w-4" />
          Expense
        </Button>
      </div>

      <div className="space-y-2">
        <Label>Category</Label>
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={field.onChange}
              disabled={isEditing}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories[currentType].map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="amount">Amount</Label>
        <Controller
          control={control}
          name="amount"
          render={({ field }) => (
            <CurrencyInput
              id="amount"
              value={field.value}
              currency={defaultCurrency}
              onValueChange={field.onChange}
              disabled={isEditing}
            />
          )}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="counterParty">
          {currentType === "income" ? "From" : "To / Merchant"}
        </Label>
        <Input
          id="counterParty"
          placeholder={
            currentType === "income" ? "e.g. Acme Corp" : "e.g. Swiggy"
          }
          {...register("counterParty")}
          disabled={isEditing}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="note">Note (optional)</Label>
        <Input id="note" placeholder="Add a note..." {...register("note")} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="date">Date</Label>
        <Input
          id="date"
          type="date"
          {...register("date")}
          disabled={isEditing}
        />
      </div>
    </form>
  );
}
