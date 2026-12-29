"use client";

import { toLocalDateKey } from "@/utils/date-key";
import { FormCard, FormColumns } from "@/components/ui/form-card";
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
import { ArrowDownRight, ArrowUpRight, Tag } from "lucide-react";
import { CATEGORY_ICONS } from "../utils/category-icons";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ContextPicker } from "@/components/ui/context-picker";
import { NavTabs } from "@/components/ui/nav-tabs";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { Textarea } from "@/components/ui/textarea";
import {
  transactionSchema,
  type Transaction as TransactionSchemaType,
} from "@/lib/validation/schemas/finance.schema";
import { isDuplicateTransaction } from "@/lib/validation/duplicate-checks/transaction.validator";
import { useToast } from "@/hooks/use-toast";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useEffect, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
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
  /**
   * Income or expense, when the page owns the switch (it lives in the page header).
   * Leave it out and the form shows its own switch at the top.
   */
  type?: TransactionType;
}



/** Income / Expense as a tab switch (in the page header of the add / edit page). */
export function TransactionTypeTabs({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
}) {
  return (
    <NavTabs
      value={value}
      onValueChange={onChange}
      tabs={[
        {
          value: "income" as const,
          label: (
            <span className="flex items-center gap-1.5" data-cy="transaction-type-income">
              <ArrowUpRight aria-hidden="true" className="size-4" />
              Income
            </span>
          ),
        },
        {
          value: "expense" as const,
          label: (
            <span className="flex items-center gap-1.5" data-cy="transaction-type-expense">
              <ArrowDownRight aria-hidden="true" className="size-4" />
              Expense
            </span>
          ),
        },
      ]}
    />
  );
}

function TransactionFormInner({
  formId,
  transaction,
  onSave,
  onDone,
  onValidityChange,
  type: typeProp,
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
          date: toLocalDateKey(Date.now()),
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

  // The page header's switch changed: follow it (and the category no longer applies).
  useEffect(() => {
    if (typeProp !== undefined && typeProp !== currentType) {
      setValue("type", typeProp, { shouldValidate: true });
      setValue("category", "", { shouldValidate: true });
    }
  }, [typeProp, currentType, setValue]);

  const getCategoryList = () => {
    if (currentType === "expense" && txContext === "work") return categories.workExpense;
    return categories[currentType];
  };

  const categoryGroup =
    currentType === "income" ? "Income" : txContext === "work" ? "Work expenses" : "Expenses";
  const categoryOptions: PickerOption<string>[] = getCategoryList().map((cat) => ({
    value: cat,
    label: cat,
    icon: CATEGORY_ICONS[cat] ?? Tag,
    group: categoryGroup,
  }));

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
          {/* Income / Expense: with no page header to hold it (the tabbed finance form), it sits at the top of the form */}
          {typeProp === undefined && <TransactionTypeTabs value={currentType} onChange={handleTypeChange} />}

      <FormColumns>
        <FormCard title="Transaction">
          <div className="space-y-2">
            <Label>Context</Label>
            <ContextPicker
              value={txContext}
              lockedTo={!isEditing && activeContext !== "all" ? activeContext : undefined}
              onChange={(ctx) => {
                setTxContext(ctx);
                setValue("category", "");
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <>
                  <OptionPicker
                    id={`${formId}-category`}
                    dataCy="transaction-category-select"
                    value={field.value}
                    onChange={field.onChange}
                    options={categoryOptions}
                    groups={[categoryGroup]}
                    placeholder="Select category"
                    title="Category"
                    description={`Choose a category for this ${currentType}.`}
                    searchPlaceholder="Search categories…"
                  />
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

        </FormCard>
        <FormCard title="Details">
          <div className="space-y-2">
            <Label htmlFor={`${formId}-counterParty`}>
              {currentType === "income" ? "From" : "To / Merchant"}
            </Label>
            <Input
              id={`${formId}-counterParty`}
              placeholder={currentType === "income" ? "Acme Corp" : "Swiggy"}
              {...register("counterParty")}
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
          <div className="space-y-2">
            <Label htmlFor={`${formId}-note`}>Note (optional)</Label>
            <Textarea
              id={`${formId}-note`}
              placeholder="Add a note..."
              rows={3}
              {...register("note")}
            />
          </div>


        </FormCard>
      </FormColumns>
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
  const [type, setType] = useState<TransactionType>(transaction?.type ?? "expense");
  const isNarrow = useIsMobile();
  const isEditing = !!transaction;
  const typeTabs = <TransactionTypeTabs value={type} onChange={setType} />;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader
          className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate"
          actions={!isNarrow ? typeTabs : undefined}
        >
          <DialogTitle>
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the details of this transaction."
              : "Record a new income or expense transaction."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        {isNarrow && <div className="shrink-0 px-4 pb-4">{typeTabs}</div>}
        <div className="flex-1 overflow-y-auto px-4 md:px-6 pb-4 pt-0 md:pt-4 md:[--fc-top:-1rem]">
          <TransactionForm
            formId="transaction-standalone-form"
            type={type}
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
