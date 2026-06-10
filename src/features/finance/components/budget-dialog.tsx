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

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function BudgetDialogInner({
  open,
  onOpenChange,
  budget,
  editingBudgetId = null,
  onSave,
}: BudgetDialogProps) {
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
          month: new Date().toISOString().slice(0, 7),
        },
    mode: "onChange",
  });

  const selectedMonth = watch("month");

  const onReset = () => onOpenChange?.(false);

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
      onSave(data as BudgetFormData);
    } else {
      throw new Error("onSave handler is required for BudgetDialog");
    }

    onReset();
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col  h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {isEditing ? "Edit Budget" : "Create Budget"}
          </DialogTitle>
          <DialogDescription>
            Set a monthly spending limit for a category to stay on track.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto  px-6 py-4 space-y-5">
          <div className="space-y-4 mt-2">
            {/* Month */}
            <div className="space-y-2">
              <Label htmlFor="month">Month</Label>
              <Controller
                control={control}
                name="month"
                render={({ field }) => (
                  <div className="space-y-1">
                    <Input {...field} id="month" type="month" />
                    {errors.month && (
                      <p className="text-xs text-destructive">
                        {errors.month.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label>Category</Label>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <div className="space-y-1">
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {isEditing &&
                          editingBudget &&
                          !availableCategories.includes(
                            editingBudget.category,
                          ) && (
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
                    {errors.category && (
                      <p className="text-xs text-destructive">
                        {errors.category.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>

            {/* Limit */}
            <div className="space-y-2">
              <Label htmlFor="limit">Budget Limit (₹)</Label>
              <Controller
                control={control}
                name="limit"
                render={({ field }) => (
                  <div className="space-y-1">
                    <CurrencyInput
                      id="limit"
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="0.00"
                      currency="INR"
                    />
                    {errors.limit && (
                      <p className="text-xs text-destructive">
                        {errors.limit.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>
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
            {isEditing ? "Update Budget" : "Create Budget"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

// ---------------------------------------------------------------------------
// Exported wrapper — key forces full remount per budget / new
// ---------------------------------------------------------------------------

export function BudgetDialog(props: BudgetDialogProps) {
  return <BudgetDialogInner key={props.editingBudgetId ?? "new"} {...props} />;
}
