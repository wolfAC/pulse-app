"use client";

import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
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

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function TransactionDialogInner({
  open,
  onOpenChange,
  transaction,
  onSave,
}: TransactionDialogProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const defaultCurrency = useSelector((state: RootState) => state.app.currency);

  const isEditing = !!transaction;

  // Initialize form with current values
  const {
    control,
    handleSubmit,
    setValue,
    register,
    watch,
    formState: { isValid, isSubmitting, errors },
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

  const currentType = watch("type");

  const handleTypeChange = (type: TransactionType) => {
    setValue("type", type);
    setValue("category", "");
  };

  const onReset = () => onOpenChange?.(false);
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
      onSave(data as TransactionFormData);
    } else {
      throw new Error("onSave handler is required for TransactionDialog");
    }

    onReset();
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the details of this transaction."
              : "Record a new income or expense transaction."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Type toggle */}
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

          {/* Category */}
          <div className="space-y-2">
            <Label>Category</Label>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <>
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
                  {errors.category && (
                    <p className="text-xs text-destructive">
                      {errors.category.message}
                    </p>
                  )}
                </>
              )}
            />
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <>
                  <CurrencyInput
                    id="amount"
                    value={field.value}
                    currency={defaultCurrency}
                    onValueChange={field.onChange}
                    disabled={isEditing}
                  />
                  {errors.amount && (
                    <p className="text-xs text-destructive">
                      {errors.amount.message}
                    </p>
                  )}
                </>
              )}
            />
          </div>

          {/* Counter Party */}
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

          {/* Note */}
          <div className="space-y-2">
            <Label htmlFor="note">Note (optional)</Label>
            <Input
              id="note"
              placeholder="Add a note..."
              {...register("note")}
            />
          </div>

          {/* Date */}
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              {...register("date")}
              disabled={isEditing}
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={onReset}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={handleSubmit(onSubmit)}
            disabled={!isValid || isSubmitting}
          >
            {isEditing ? "Save Changes" : "Add Transaction"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

// ---------------------------------------------------------------------------
// Exported wrapper — key forces full remount per transaction / new
// ---------------------------------------------------------------------------

export function TransactionDialog(props: TransactionDialogProps) {
  return (
    <TransactionDialogInner key={props.transaction?.id ?? "new"} {...props} />
  );
}
