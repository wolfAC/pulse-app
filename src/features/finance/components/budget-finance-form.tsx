"use client";

import { useEffect } from "react";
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
import { useBudgets } from "@/features/finance/hooks/useBudgets";
import { BudgetDialogProps, BudgetFormData } from "@/features/finance/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import {
  budgetSchema,
  type Budget as BudgetSchemaType,
} from "@/lib/validation/schemas/finance.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { categories } from "../constants";

interface BudgetFinanceFormProps extends Omit<BudgetDialogProps, "open"> {
  onValidityChange?: (state: { isValid: boolean; isSubmitting: boolean }) => void;
}

export function BudgetFinanceForm({
  budget,
  editingBudgetId = null,
  onSave,
  onOpenChange,
  onValidityChange,
}: BudgetFinanceFormProps) {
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
  const isEditing = Boolean(editingBudget);

  const {
    control,
    handleSubmit,
    watch,
    trigger,
    formState: { isValid, isSubmitting },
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
          month: new Date().toISOString().slice(0, 7),
        },
    mode: "onChange",
  });

  useEffect(() => {
    trigger();
  }, [trigger]);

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

  const onSubmit = async (data: BudgetSchemaType) => {
    if (!currentEmail) return;
    if (onSave) {
      await onSave(data as BudgetFormData);
      onOpenChange?.(false);
    }
  };

  return (
    <form
      id="finance-budget-form"
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
    >
      <div className="space-y-2">
        <Label htmlFor="month">Month</Label>
        <Controller
          control={control}
          name="month"
          render={({ field }) => (
            <Input {...field} id="month" type="month" />
          )}
        />
      </div>

      <div className="space-y-2">
        <Label>Category</Label>
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {isEditing &&
                  editingBudget &&
                  !availableCategories.includes(editingBudget.category) && (
                    <SelectItem value={editingBudget.category}>
                      {editingBudget.category}
                    </SelectItem>
                  )}
                {availableCategories.map((cat) => (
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
        <Label htmlFor="limit">Budget Limit (₹)</Label>
        <Controller
          control={control}
          name="limit"
          render={({ field }) => (
            <CurrencyInput
              id="limit"
              value={field.value}
              onValueChange={field.onChange}
              placeholder="0.00"
              currency="INR"
            />
          )}
        />
      </div>
    </form>
  );
}
