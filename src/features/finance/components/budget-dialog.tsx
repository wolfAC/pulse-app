"use client";

import { FormCard, FormColumns } from "@/components/ui/form-card";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";


import { useBudgets } from "@/features/finance/hooks/queries";
import { BudgetDialogProps, BudgetFormData } from "@/features/finance/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import {
  budgetSchema,
  type Budget as BudgetSchemaType,
} from "@/lib/validation/schemas/finance.schema";
import type { Budget } from "@/db/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { categories } from "../constants";
import { Tag } from "lucide-react";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { CATEGORY_ICONS } from "../utils/category-icons";

// ---------------------------------------------------------------------------
// Shared form — reused by BudgetDialog and FinanceDialog
// ---------------------------------------------------------------------------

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

  return (
    <form id={formId} onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FormColumns>
        <FormCard title="Budget">
          <div className="space-y-2">
            <Label>Month</Label>
            <Controller
              control={control}
              name="month"
              render={({ field }) => (
                <div className="space-y-1.5">
                  <DateFilter
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    variant="month"
                    dataCy="budget-month-input"
                  />
                  {errors.month && field.value && (
                    <p id="month-error" role="alert" className="text-xs text-destructive">
                      {errors.month.message}
                    </p>
                  )}
                </div>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label>Category</Label>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <div className="space-y-1.5">
                  <OptionPicker
                    id="budget-category"
                    dataCy="budget-category-select"
                    value={field.value}
                    onChange={field.onChange}
                    options={categoryOptions}
                    groups={["Expenses"]}
                    placeholder="Select category"
                    title="Category"
                    description="Choose a category for this budget."
                    searchPlaceholder="Search categories…"
                  />
                  {errors.category && field.value && (
                    <p id="category-error" role="alert" className="text-xs text-destructive">
                      {errors.category.message}
                    </p>
                  )}
                </div>
              )}
            />
          </div>

        </FormCard>
        <FormCard title="Limit">
          <div className="space-y-2">
            <Label htmlFor={`${formId}-limit`}>Budget Limit (₹)</Label>
            <Controller
              control={control}
              name="limit"
              render={({ field }) => (
                <div className="space-y-1.5">
                  <CurrencyInput
                    id={`${formId}-limit`}
                    value={field.value}
                    onValueChange={field.onChange}
                    placeholder="0.00"
                    currency="INR"
                    aria-invalid={!!errors.limit && !!field.value}
                    aria-describedby={errors.limit && field.value ? `${formId}-limit-error` : undefined}
                  />
                  {errors.limit && !!field.value && (
                    <p id={`${formId}-limit-error`} role="alert" className="text-xs text-destructive">
                      {errors.limit.message}
                    </p>
                  )}
                </div>
              )}
            />
          </div>
        </FormCard>
      </FormColumns>
    </form>
  );
}

export function BudgetForm(props: BudgetFormProps) {
  return <BudgetFormInner key={props.editingBudgetId ?? "new"} {...props} />;
}

// ---------------------------------------------------------------------------
// Standalone dialog wrapper
// ---------------------------------------------------------------------------

function BudgetDialogInner({
  open,
  onOpenChange,
  budget,
  editingBudgetId = null,
  onSave,
}: BudgetDialogProps) {
  const [saveState, setSaveState] = useState({
    isValid: false,
    isSubmitting: false,
  });
  const isEditing = !!editingBudgetId || !!budget;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate">
          <DialogTitle>
            {isEditing ? "Edit Budget" : "Create Budget"}
          </DialogTitle>
          <DialogDescription>
            Set a monthly spending limit for a category to stay on track.
          </DialogDescription>
        </ResponsiveDialogHeader>
        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-5 mt-2 [--fc-top:-1rem]">
          <BudgetForm
            formId="budget-standalone-form"
            editingBudgetId={editingBudgetId}
            budget={budget}
            onSave={onSave}
            onDone={() => onOpenChange?.(false)}
            onValidityChange={setSaveState}
          />
        </div>
        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange?.(false)}
          >
            Cancel
          </Button>
          <Button
            className="flex-1"
            form="budget-standalone-form"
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

export function BudgetDialog(props: BudgetDialogProps) {
  return <BudgetDialogInner key={props.editingBudgetId ?? "new"} {...props} />;
}
