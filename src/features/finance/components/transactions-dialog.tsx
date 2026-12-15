"use client";

import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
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
import type { Transaction } from "@/db/types";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ContextPicker } from "@/components/ui/context-picker";
import {
  transactionSchema,
  type Transaction as TransactionSchemaType,
} from "@/lib/validation/schemas/finance.schema";
import { isDuplicateTransaction } from "@/lib/validation/duplicate-checks/transaction.validator";
import { useToast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useEffect, useState } from "react";
import { categories } from "../constants";
import { useLoans } from "../hooks/queries";
import { LOAN_CATEGORY } from "../utils/commitments";

// ---------------------------------------------------------------------------
// Shared form — reused by TransactionDialog and FinanceDialog
// ---------------------------------------------------------------------------

export interface TransactionFormProps {
  formId: string;
  transaction?: Transaction;
  onSave?: (data: TransactionFormData) => void | Promise<void>;
  onDone?: () => void;
  onValidityChange?: (state: { isValid: boolean; isSubmitting: boolean }) => void;
}

function TransactionFormInner({
  formId,
  transaction,
  onSave,
  onDone,
  onValidityChange,
}: TransactionFormProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const defaultCurrency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const activeContext = usePrefs((p) => p.activeContext).data ?? DEFAULT_PREFS.activeContext;
  const [txContext, setTxContext] = useState<"work" | "personal">(
    transaction?.context ?? (activeContext === "all" ? "personal" : activeContext)
  );

  const isEditing = !!transaction;
  // An EMI can be tied to one of the user's loans, so it counts towards "paid so far".
  const { loans } = useLoans(currentEmail);
  const [loanId, setLoanId] = useState(transaction?.loanId ?? "");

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
          currency: transaction.currency || defaultCurrency,
          note: transaction.note ?? "",
          date: new Date(transaction.transactionDate).toISOString().split("T")[0],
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
    onValidityChange?.({ isValid, isSubmitting });
  }, [isValid, isSubmitting, onValidityChange]);

  const currentType = watch("type");

  const handleTypeChange = (type: TransactionType) => {
    setValue("type", type);
    setValue("category", "");
  };

  const getCategoryList = () => {
    if (currentType === "expense" && txContext === "work") return categories.workExpense;
    return categories[currentType];
  };

  const onSubmit = async (data: TransactionSchemaType) => {
    if (!currentEmail) return;

    if (!isEditing) {
      const isDup = await isDuplicateTransaction(
        data.amount,
        new Date(data.date).toISOString(),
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

    await onSave?.({
      ...data,
      context: txContext,
      loanId: data.category === LOAN_CATEGORY && loanId ? loanId : undefined,
    } as TransactionFormData);
    onDone?.();
  };

  return (
    <form id={formId} onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-2">
        <Label>Context</Label>
        <ContextPicker
          value={txContext}
          onChange={(ctx) => {
            setTxContext(ctx);
            setValue("category", "");
          }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Transaction type">
        <Button
          type="button"
          role="radio"
          aria-checked={currentType === "income"}
          variant={currentType === "income" ? "default" : "outline"}
          onClick={() => handleTypeChange("income")}
          className="w-full"
        >
          <ArrowUpRight aria-hidden="true" className="mr-2 size-4" />
          Income
        </Button>
        <Button
          type="button"
          role="radio"
          aria-checked={currentType === "expense"}
          variant={currentType === "expense" ? "default" : "outline"}
          onClick={() => handleTypeChange("expense")}
          className="w-full"
        >
          <ArrowDownRight aria-hidden="true" className="mr-2 size-4" />
          Expense
        </Button>
      </div>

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
              >
                <SelectTrigger
                  data-cy="transaction-category-select"
                  aria-invalid={!!errors.category && !!field.value}
                  aria-describedby={errors.category && field.value ? `${formId}-category-error` : undefined}
                >
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {getCategoryList().map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.category && field.value && (
                <p id={`${formId}-category-error`} role="alert" className="text-xs text-destructive">{errors.category.message}</p>
              )}
            </>
          )}
        />
      </div>

      {watch("category") === LOAN_CATEGORY && currentType === "expense" && loans.some((l) => l.status === "active" || l.id === loanId) && (
        <div className="space-y-2">
          <Label>Loan (optional)</Label>
          <Select value={loanId || "none"} onValueChange={(v) => setLoanId(v === "none" ? "" : v)}>
            <SelectTrigger data-cy="transaction-loan-select">
              <SelectValue placeholder="Not linked to a loan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Not linked to a loan</SelectItem>
              {loans
                .filter((l) => l.status === "active" || l.id === loanId)
                .map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.title}</SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor={`${formId}-amount`}>Amount</Label>
        <Controller
          control={control}
          name="amount"
          render={({ field }) => (
            <>
              <CurrencyInput
                id={`${formId}-amount`}
                data-cy="currency-amount-input"
                value={field.value}
                currency={defaultCurrency}
                onValueChange={field.onChange}
                aria-invalid={!!errors.amount && !!field.value}
                aria-describedby={errors.amount && field.value ? `${formId}-amount-error` : undefined}
              />
              {errors.amount && !!field.value && (
                <p id={`${formId}-amount-error`} role="alert" className="text-xs text-destructive">{errors.amount.message}</p>
              )}
            </>
          )}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${formId}-counterParty`}>
          {currentType === "income" ? "From" : "To / Merchant"}
        </Label>
        <Input
          id={`${formId}-counterParty`}
          placeholder={currentType === "income" ? "e.g. Acme Corp" : "e.g. Swiggy"}
          {...register("counterParty")}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${formId}-note`}>Note (optional)</Label>
        <Input
          id={`${formId}-note`}
          placeholder="Add a note..."
          {...register("note")}
        />
      </div>

      <div className="space-y-2">
        <Label>Date</Label>
        <Controller
          control={control}
          name="date"
          render={({ field }) => (
            <DateFilter
              value={field.value ?? ""}
              onChange={field.onChange}
              variant="full"
              dataCy="transaction-date-input"
            />
          )}
        />
      </div>
    </form>
  );
}

export function TransactionForm(props: TransactionFormProps) {
  return (
    <TransactionFormInner key={props.transaction?.id ?? "new"} {...props} />
  );
}

// ---------------------------------------------------------------------------
// Standalone dialog wrapper
// ---------------------------------------------------------------------------

function TransactionDialogInner({
  open,
  onOpenChange,
  transaction,
  onSave,
}: TransactionDialogProps) {
  const [saveState, setSaveState] = useState({ isValid: false, isSubmitting: false });
  const isEditing = !!transaction;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate">
          <DialogTitle>
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the details of this transaction."
              : "Record a new income or expense transaction."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <TransactionForm
            formId="transaction-standalone-form"
            transaction={transaction}
            onSave={onSave}
            onDone={() => onOpenChange?.(false)}
            onValidityChange={setSaveState}
          />
        </div>
        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange?.(false)}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            form="transaction-standalone-form"
            type="submit"
            disabled={!saveState.isValid || saveState.isSubmitting}
          >
            Save
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function TransactionDialog(props: TransactionDialogProps) {
  return (
    <TransactionDialogInner key={props.transaction?.id ?? "new"} {...props} />
  );
}
