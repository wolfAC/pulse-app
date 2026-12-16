"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { recurringSchema, type RecurringFormValues } from "@/lib/validation/schemas/finance.schema";
import type { RecurringTransaction } from "@/db/types";
import { categories } from "../constants";
import { FREQUENCY_LABELS, todayLocal, type Frequency } from "../utils/recurrence";

export interface RecurringDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Set to edit an existing payment. */
  item?: RecurringTransaction;
  onSave: (data: RecurringFormValues) => Promise<void>;
}

function RecurringDialogInner({ open, onOpenChange, item, onSave }: RecurringDialogProps) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const isEditing = !!item;
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { isValid, isSubmitting, errors },
  } = useForm<RecurringFormValues>({
    resolver: zodResolver(recurringSchema),
    mode: "onChange",
    defaultValues: item
      ? {
          title: item.title,
          type: item.type,
          category: item.category,
          amount: item.amount,
          frequency: item.frequency,
          startDate: item.nextDueDate,
          endDate: item.endDate ?? "",
          counterParty: item.counterParty ?? "",
        }
      : {
          title: "",
          type: "expense",
          category: "",
          amount: 0,
          frequency: "monthly",
          startDate: todayLocal(),
          endDate: "",
          counterParty: "",
        },
  });

  const type = watch("type");
  const categoryList = type === "income" ? categories.income : categories.expense;

  const submit = async (data: RecurringFormValues) => {
    try {
      await onSave(data);
    } catch {
      return; // the screen has shown the error; keep the form open so nothing typed is lost
    }
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col max-h-[90vh] md:max-h-[72vh] p-0 gap-0" data-cy="recurring-dialog">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>{isEditing ? "Edit recurring payment" : "Add recurring payment"}</DialogTitle>
          <DialogDescription>
            You get a reminder on each due date and confirm it before anything is recorded.
          </DialogDescription>
        </ResponsiveDialogHeader>

        <form id="recurring-form" onSubmit={handleSubmit(submit)} className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="recurring-title">Name</Label>
            <Input id="recurring-title" data-cy="recurring-title" placeholder="e.g. Car EMI, Rent, Netflix" {...register("title")} />
            {errors.title && <p role="alert" className="text-xs text-destructive">{errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment type">
            {(["expense", "income"] as const).map((t) => (
              <Button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                variant={type === t ? "default" : "outline"}
                onClick={() => {
                  setValue("type", t, { shouldValidate: true });
                  setValue("category", "", { shouldValidate: true });
                }}
                className="w-full capitalize"
              >
                {t}
              </Button>
            ))}
          </div>

          <div className="space-y-2">
            <Label>Category</Label>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger data-cy="recurring-category-select">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryList.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="recurring-amount">Amount</Label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <CurrencyInput
                  id="recurring-amount"
                  data-cy="recurring-amount-input"
                  value={field.value}
                  currency={currency}
                  onValueChange={field.onChange}
                />
              )}
            />
            {errors.amount && !!watch("amount") && <p role="alert" className="text-xs text-destructive">{errors.amount.message}</p>}
          </div>

          <div className="space-y-2">
            <Label>Repeats</Label>
            <Controller
              control={control}
              name="frequency"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger data-cy="recurring-frequency-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(FREQUENCY_LABELS) as Frequency[]).map((f) => (
                      <SelectItem key={f} value={f}>{FREQUENCY_LABELS[f]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label>{isEditing ? "Next due date" : "First due date"}</Label>
            <Controller
              control={control}
              name="startDate"
              render={({ field }) => (
                <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="recurring-start-date" />
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="recurring-payee">{type === "income" ? "From (optional)" : "To / merchant (optional)"}</Label>
            <Input id="recurring-payee" placeholder="e.g. HDFC Bank" {...register("counterParty")} />
          </div>
        </form>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            form="recurring-form"
            type="submit"
            data-cy="recurring-save"
            disabled={!isValid || isSubmitting}
          >
            Save
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Add or edit a recurring payment. Presentational: the screen saves it and shows the toast. */
export function RecurringDialog(props: RecurringDialogProps) {
  // Remounts for each payment (or a fresh add) so the form starts from the right values.
  return <RecurringDialogInner key={`${props.open}-${props.item?.id ?? "new"}`} {...props} />;
}
