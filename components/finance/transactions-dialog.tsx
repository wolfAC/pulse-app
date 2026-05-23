"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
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
import { categories, TransactionType } from "@/lib/types/finance";
import type { Transaction } from "@/lib/types/finance";
import type { RootState } from "@/store/index";
import { addTransaction } from "@/store/slices/finance";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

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

const emptyForm = {
  type: "expense" as TransactionType,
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
  const dispatch = useDispatch();
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );
  const defaultCurrency = useSelector(
    (state: RootState) => state.app.currency,
  );

  const isEditing = !!transaction;
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (open) {
      if (transaction) {
        setForm({
          type: transaction.type,
          category: transaction.category,
          amount: transaction.amount,
          currency: (transaction as any).currency || defaultCurrency,
          note: transaction.note ?? "",
          date: new Date(transaction.createdAt).toISOString().split("T")[0],
          counterParty: transaction.counterParty ?? "",
        });
      } else {
        setForm({
          ...emptyForm,
          currency: defaultCurrency,
        });
      }
    }
  }, [transaction, open, defaultCurrency]);

  const setField =
    (key: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const reset = () => {
    setForm({
      ...emptyForm,
      currency: defaultCurrency,
    });
    onOpenChange(false);
  };

  const handleTypeChange = (type: TransactionType) => {
    setForm((f) => ({ ...f, type, category: "" }));
  };

  const handleSubmit = () => {
    if (!form.category || !form.amount) return;

    // If a custom onSave handler is provided (e.g. from edit route), delegate to it
    if (onSave) {
      onSave({
        type: form.type,
        amount: form.amount,
        currency: form.currency,
        category: form.category,
        note: form.note || undefined,
        counterParty: form.counterParty || undefined,
        date: form.date,
      });
      return; // caller is responsible for closing / navigating
    }

    // Default: add new transaction via dispatch
    if (!currentEmail) return;
    dispatch(
      addTransaction({
        id: Date.now().toString(),
        userEmail: currentEmail as "wolf8132609@gmail.com",
        type: form.type,
        amount: form.amount,
        category: form.category,
        note: form.note || undefined,
        counterParty: form.counterParty || undefined,
        source: "manual",
        createdAt: new Date(form.date).getTime(),
      }),
    );

    reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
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
              variant={form.type === "income" ? "default" : "outline"}
              onClick={() => handleTypeChange("income")}
              className="w-full"
            >
              <ArrowUpRight className="mr-2 h-4 w-4" />
              Income
            </Button>
            <Button
              type="button"
              variant={form.type === "expense" ? "default" : "outline"}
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
            <Select
              value={form.category}
              onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories[form.type].map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <CurrencyInput
              id="amount"
              value={form.amount}
              currency={form.currency}
              onChange={(val: number) => setForm((f) => ({ ...f, amount: val }))}
            />
          </div>

          {/* Counter Party */}
          <div className="space-y-2">
            <Label htmlFor="counterParty">
              {form.type === "income" ? "From" : "To / Merchant"}
            </Label>
            <Input
              id="counterParty"
              placeholder={
                form.type === "income" ? "e.g. Acme Corp" : "e.g. Swiggy"
              }
              value={form.counterParty}
              onChange={setField("counterParty")}
            />
          </div>

          {/* Note */}
          <div className="space-y-2">
            <Label htmlFor="note">Note (optional)</Label>
            <Input
              id="note"
              placeholder="Add a note..."
              value={form.note}
              onChange={setField("note")}
            />
          </div>

          {/* Date */}
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={form.date}
              onChange={setField("date")}
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={reset}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!form.category || !form.amount}
          >
            {isEditing ? "Save Changes" : "Add Transaction"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}
