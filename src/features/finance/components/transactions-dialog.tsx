"use client";

import { toLocalDateKey } from "@/utils/date-key";
import { Button } from "@/components/ui/button";
import { ContextPicker } from "@/components/ui/context-picker";
import { DateFilter } from "@/components/ui/date-filter";
import { FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Transaction } from "@/db/types";
import { TransactionFormData, TransactionType } from "@/features/finance/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { isDuplicateTransaction } from "@/lib/validation/duplicate-checks/transaction.validator";
import { transactionSchema, type Transaction as TransactionSchemaType } from "@/lib/validation/schemas/finance.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Tag } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { CATEGORY_ICONS } from "../utils/category-icons";
import { AmountInput, FieldError, POP_BODY } from "./form-parts";
import { categories } from "../constants";
import { useBudgets, useLoans, useTransactions } from "../hooks/queries";
import { LOAN_CATEGORY } from "../utils/commitments";
import { formatMoney } from "../utils/money";

// The transaction form of FinanceDialog.

export interface TransactionFormProps {
  formId: string;
  transaction?: Transaction;
  onSave?: (data: TransactionFormData) => void | Promise<void>;
  onDone?: () => void;
  onValidityChange?: (state: { isValid: boolean; isSubmitting: boolean }) => void;
  /** Income or expense; the switch is in the pop-up's header. */
  type: TransactionType;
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

  // The page header's switch changed: follow it (and the category no longer applies).
  useEffect(() => {
    if (typeProp !== currentType) {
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

  const amount = watch("amount");
  const category = watch("category");
  const counterParty = watch("counterParty");
  const month = (watch("date") ?? "").slice(0, 7);
  const { budgets } = useBudgets({ userEmail: currentEmail, month });
  const { transactions } = useTransactions({ userEmail: currentEmail, all: true });

  // The categories used most, one tap away; the rest are behind the Category row.
  const uses = new Map<string, number>();
  for (const t of transactions) if (t.type === currentType) uses.set(t.category, (uses.get(t.category) ?? 0) + 1);
  const chips = [...getCategoryList()].sort((a, b) => (uses.get(b) ?? 0) - (uses.get(a) ?? 0)).slice(0, 4);
  if (category && !chips.includes(category)) chips[3] = category;

  const budget = currentType === "expense" ? budgets.find((b) => b.category === category) : undefined;
  const left = budget
    ? budget.limit - (amount || 0) - transactions
        .filter((t) => t.type === "expense" && t.category === category && t.transactionDate.startsWith(month) && t.id !== transaction?.id)
        .reduce((sum, t) => sum + t.amount, 0)
    : 0;
  const hint = budget
    ? left >= 0 ? `${formatMoney(left, defaultCurrency)} left for ${category} after this` : `${formatMoney(-left, defaultCurrency)} over the ${category} budget with this`
    : counterParty ? `${currentType === "income" ? "from" : "to"} ${counterParty}` : "";
  const openLoans = loans.filter((l) => l.status === "active" || l.id === loanId);

  return (
    <form id={formId} onSubmit={handleSubmit(onSubmit)} className={POP_BODY}>
      <Controller
        control={control}
        name="amount"
        render={({ field }) => (
          <>
            <AmountInput
              id={`${formId}-amount`}
              aria-label="Amount"
              data-cy="currency-amount-input"
              value={field.value}
              currency={defaultCurrency}
              onValueChange={field.onChange}
              aria-invalid={!!errors.amount && !!field.value}
              aria-describedby={errors.amount && field.value ? `${formId}-amount-error` : undefined}
            />
            <FieldError id={`${formId}-amount-error`} message={field.value ? errors.amount?.message : undefined} />
          </>
        )}
      />
      {hint && <p className="mb-2 text-[0.9375rem] text-muted-foreground">{hint}</p>}

      <div role="group" aria-label="Common categories" className="mb-2 flex flex-wrap gap-1">
        {chips.map((c) => {
          const Icon = CATEGORY_ICONS[c] ?? Tag;
          return (
            <Button
              key={c}
              type="button"
              size="sm"
              variant={c === category ? "default" : "secondary"}
              aria-pressed={c === category}
              data-cy="transaction-category-chip"
              onClick={() => setValue("category", c, { shouldValidate: true })}
            >
              <Icon aria-hidden="true" className="size-4" />
              {c}
            </Button>
          );
        })}
      </div>

      <FormCard title="Transaction">
        <div>
          <Label>Category</Label>
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <div>
                <OptionPicker
                  id={`${formId}-category`}
                  dataCy="transaction-category-select"
                  className="border-0 bg-transparent! px-0 text-right font-semibold [&>svg:first-child]:hidden"
                  value={field.value}
                  onChange={field.onChange}
                  options={categoryOptions}
                  groups={[categoryGroup]}
                  placeholder="Pick one"
                  title="Which category?"
                  description={`Choose a category for this ${currentType}.`}
                  searchPlaceholder="Search categories…"
                />
                <FieldError id={`${formId}-category-error`} message={field.value ? errors.category?.message : undefined} />
              </div>
            )}
          />
        </div>
        <div>
          <Label>When</Label>
          <Controller
            control={control}
            name="date"
            render={({ field }) => (
              <div>
                <DateFilter value={field.value ?? ""} onChange={field.onChange} variant="full" dataCy="transaction-date-input" />
              </div>
            )}
          />
        </div>
        <div>
          <Label htmlFor={`${formId}-counterParty`}>{currentType === "income" ? "From" : "To"}</Label>
          <Input id={`${formId}-counterParty`} placeholder={currentType === "income" ? "Acme Corp" : "Swiggy"} {...register("counterParty")} />
        </div>
        <div>
          <Label htmlFor={`${formId}-note`}>Note</Label>
          <Textarea id={`${formId}-note`} placeholder="Add a note" rows={2} {...register("note")} />
        </div>
        <div>
          <Label>For</Label>
          <ContextPicker
            value={txContext}
            lockedTo={!isEditing && activeContext !== "all" ? activeContext : undefined}
            onChange={(ctx) => {
              setTxContext(ctx);
              setValue("category", "");
            }}
          />
        </div>
        {category === LOAN_CATEGORY && currentType === "expense" && openLoans.length > 0 && (
          <div>
            <Label>Loan</Label>
            <Select value={loanId || "none"} onValueChange={(v) => setLoanId(v === "none" ? "" : v)}>
              <SelectTrigger data-cy="transaction-loan-select">
                <SelectValue placeholder="Not linked" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not linked</SelectItem>
                {openLoans.map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </FormCard>
    </form>
  );
}

export function TransactionForm(props: TransactionFormProps) {
  return <TransactionFormInner key={props.transaction?.id ?? "new"} {...props} />;
}
