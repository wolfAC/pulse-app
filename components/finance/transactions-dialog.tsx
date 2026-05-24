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
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Transaction } from "@/lib/types/finance";
import { categories, TransactionType } from "@/lib/types/finance";
import { financeService } from "@/services/financeService";
import type { RootState } from "@/store/index";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useSelector } from "react-redux";
import { useForm, Controller } from "react-hook-form";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TransactionFormData {
  type: TransactionType;
  amount: number;
  currency: string;
  category: string;
  note?: string;
  counterParty?: string;
  date: string;
}

interface TransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Transaction | null;
  onSave?: (data: TransactionFormData) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const emptyForm: TransactionFormData = {
  type: "expense",
  category: "",
  amount: 0,
  currency: "INR",
  note: "",
  date: new Date().toISOString().split("T")[0],
  counterParty: "",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function TransactionDialog({
  open,
  onOpenChange,
  transaction,
  onSave,
}: TransactionDialogProps) {
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );
  const defaultCurrency = useSelector((state: RootState) => state.app.currency);

  const isEditing = !!transaction;

  // Initialize form with current values
  const {
    control,
    handleSubmit,
    setValue,
    register,
    watch,
    reset,
    formState: { isValid },
  } = useForm<TransactionFormData>({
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
          ...emptyForm,
          currency: defaultCurrency,
        },
    mode: "onChange",
  });

  const currentType = watch("type");

  const handleTypeChange = (type: TransactionType) => {
    setValue("type", type);
    setValue("category", "");
  };

  const onReset = () => {
    reset({
      ...emptyForm,
      currency: defaultCurrency,
    });
    onOpenChange(false);
  };

  const onSubmit = async (data: TransactionFormData) => {
    if (!data.category || !data.amount) return;

    if (onSave) {
      onSave(data);
      return;
    }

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

    onReset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onReset();
        else onOpenChange(true);
      }}
    >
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
            >
              <ArrowUpRight className="mr-2 h-4 w-4" />
              Income
            </Button>
            <Button
              type="button"
              variant={currentType === "expense" ? "default" : "outline"}
              onClick={() => handleTypeChange("expense")}
              className="w-full"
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
              rules={{ required: true }}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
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

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <Controller
              control={control}
              name="amount"
              rules={{ required: true, min: 0.01 }}
              render={({ field }) => (
                <CurrencyInput
                  id="amount"
                  value={field.value}
                  currency={defaultCurrency}
                  onValueChange={field.onChange}
                />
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
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={onReset}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={!isValid}
          >
            {isEditing ? "Save Changes" : "Add Transaction"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}
