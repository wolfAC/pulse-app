"use client";

import { DateFilter } from "@/components/ui/date-filter";
import { FormCard } from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { AmountInput, FieldError, POP_BODY } from "./form-parts";

import { useBudgets } from "@/features/finance/hooks/queries";
import { BudgetFormData } from "@/features/finance/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import {
  budgetSchema,
  type Budget as BudgetSchemaType,
} from "@/lib/validation/schemas/finance.schema";
import type { Budget } from "@/db/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { categories } from "../constants";
import { Tag } from "lucide-react";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { CATEGORY_ICONS } from "../utils/category-icons";

// The budget form of FinanceDialog.

export interface BudgetFormProps {
  formId: string;
  editingBudgetId?: string | null;
  budget?: Budget | null;
  onSave?: (data: BudgetFormData) => void | Promise<void>;
  onDone?: () => void;
  onValidityChange?: (state: {
    isValid: boolean;
    isSubmitting: boolean;
  }) => void;
}

function BudgetFormInner({
  formId,
  editingBudgetId = null,
  budget,
  onSave,
  onDone,
  onValidityChange,
}: BudgetFormProps) {
  const currentEmail = useCurrentEmail();
  const { budgets } = useBudgets();

  const editingBudget =
    budget ||
    (editingBudgetId
      ? budgets.find(
          (b) =>
            (typeof b.id === "number" ? String(b.id) : b.id) ===
            editingBudgetId,
        )
      : null);

  const {
    control,
    handleSubmit,
    watch,
    formState: { isValid, isSubmitting, errors },
  } = useForm<BudgetSchemaType>({
    resolver: zodResolver(budgetSchema),
    defaultValues: editingBudget
      ? {
          category: editingBudget.category,
          limit: editingBudget.limit,
          month: editingBudget.month,
        }
      : {
          category: "",
          limit: 0,
          // Local date, not toISOString() (UTC) — near a month boundary in
          // timezones ahead of UTC, UTC would still read the previous month.
          month: (() => {
            const d = new Date();
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          })(),
        },
    mode: "onChange",
  });

  useEffect(() => {
    onValidityChange?.({ isValid, isSubmitting });
  }, [isValid, isSubmitting, onValidityChange]);

  const selectedMonth = watch("month");

  const usedCategories = budgets
    .filter(
      (b) =>
        b.month === selectedMonth &&
        b.userEmail === currentEmail &&
        (typeof b.id === "number" ? String(b.id) : b.id) !== editingBudgetId,
    )
    .map((b) => b.category);

  const availableCategories = categories?.expense?.filter(
    (c) => !usedCategories.includes(c),
  );

  // The categories still free this month (plus the one being edited, even if it is not in the list).
  const categoryOptions: PickerOption<string>[] = [
    ...(editingBudget && !availableCategories.includes(editingBudget.category) ? [editingBudget.category] : []),
    ...availableCategories,
  ].map((c) => ({ value: c, label: c, icon: CATEGORY_ICONS[c] ?? Tag, group: "Expenses" }));

  const onSubmit = async (data: BudgetSchemaType) => {
    if (!currentEmail) return;
    await onSave?.(data as BudgetFormData);
    onDone?.();
  };

  const category = watch("category");

  return (
    <form id={formId} onSubmit={handleSubmit(onSubmit)} className={POP_BODY}>
      <Controller
        control={control}
        name="limit"
        render={({ field }) => (
          <>
            <AmountInput
              id={`${formId}-limit`}
              aria-label="Monthly limit"
              value={field.value}
              onValueChange={field.onChange}
              currency="INR"
              aria-invalid={!!errors.limit && !!field.value}
              aria-describedby={errors.limit && field.value ? `${formId}-limit-error` : undefined}
            />
            <FieldError id={`${formId}-limit-error`} message={field.value ? errors.limit?.message : undefined} />
          </>
        )}
      />
      <p className="mb-2 text-[0.9375rem] text-muted-foreground">{category ? `a month for ${category}` : "a month"}</p>
      <FormCard title="Budget">
        <div>
          <Label>Category</Label>
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <div>
                <OptionPicker
                  id="budget-category"
                  dataCy="budget-category-select"
                  className="border-0 bg-transparent! px-0 text-right font-semibold [&>svg:first-child]:hidden"
                  value={field.value}
                  onChange={field.onChange}
                  options={categoryOptions}
                  groups={["Expenses"]}
                  placeholder="Pick one"
                  title="Which category?"
                  description="Choose a category for this budget."
                  searchPlaceholder="Search categories…"
                />
                <FieldError id="category-error" message={field.value ? errors.category?.message : undefined} />
              </div>
            )}
          />
        </div>
        <div>
          <Label>Month</Label>
          <Controller
            control={control}
            name="month"
            render={({ field }) => (
              <div>
                <DateFilter value={field.value ?? ""} onChange={field.onChange} variant="month" dataCy="budget-month-input" />
                <FieldError id="month-error" message={field.value ? errors.month?.message : undefined} />
              </div>
            )}
          />
        </div>
      </FormCard>
    </form>
  );
}

export function BudgetForm(props: BudgetFormProps) {
  const { budgets } = useBudgets();
  // The form takes its values once, so it waits for the budget it edits.
  if (props.editingBudgetId && !props.budget && !budgets.some((b) => String(b.id) === props.editingBudgetId)) return null;
  return <BudgetFormInner key={props.editingBudgetId ?? "new"} {...props} />;
}
