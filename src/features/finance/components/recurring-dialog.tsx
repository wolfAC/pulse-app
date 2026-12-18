"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownRight, ArrowUpRight, Tag } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { FormCard, FormColumns } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { ResponsiveDialogFooter } from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { recurringSchema, type RecurringFormValues } from "@/lib/validation/schemas/finance.schema";
import type { RecurringTransaction } from "@/db/types";
import { categories } from "../constants";
import { FREQUENCY_LABELS, todayLocal, type Frequency } from "../utils/recurrence";
import { CATEGORY_ICONS } from "../utils/category-icons";

export interface RecurringBodyProps {
  /** Set to edit an existing payment. */
  item?: RecurringTransaction;
  onSave: (data: RecurringFormValues) => Promise<void>;
  /** Called after a successful save, to close the page. */
  onDone: () => void;
}

/**
 * The recurring-payment form and its footer, for the commitment page
 * (`CommitmentDialog`). Presentational: the screen saves it and shows the toast.
 */
export function RecurringBody({ item, onSave, onDone }: RecurringBodyProps) {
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
  const categoryGroup = type === "income" ? "Income" : "Expenses";
  const categoryOptions: PickerOption<string>[] = categoryList.map((c) => ({
    value: c,
    label: c,
    icon: CATEGORY_ICONS[c] ?? Tag,
    group: categoryGroup,
  }));

  const submit = async (data: RecurringFormValues) => {
    try {
      await onSave(data);
    } catch {
      return; // the screen has shown the error; keep the form open so nothing typed is lost
    }
    onDone();
  };

  return (
    <>
      <form
        id="recurring-form"
        onSubmit={handleSubmit(submit)}
        className="flex-1 overflow-y-auto px-4 pb-4 pt-0 space-y-5 md:px-6"
      >
        <FormColumns className="mt-4 max-md:mt-0">
          <FormCard title="Payment">
            <div className="space-y-2">
              <Label htmlFor="recurring-title">Name</Label>
              <Input id="recurring-title" data-cy="recurring-title" placeholder="Car EMI, Rent, Netflix" {...register("title")} />
              {errors.title && <p role="alert" className="text-xs text-destructive">{errors.title.message}</p>}
            </div>

            {/* Expense / Income as a tab switch */}
            <NavTabs
              fullWidth
              value={type}
              onValueChange={(t) => {
                setValue("type", t, { shouldValidate: true });
                setValue("category", "", { shouldValidate: true });
              }}
              tabs={[
                {
                  value: "expense" as const,
                  label: (
                    <span className="flex items-center gap-1.5" data-cy="recurring-type-expense">
                      <ArrowDownRight aria-hidden="true" className="size-4" />
                      Expense
                    </span>
                  ),
                },
                {
                  value: "income" as const,
                  label: (
                    <span className="flex items-center gap-1.5" data-cy="recurring-type-income">
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                      Income
                    </span>
                  ),
                },
              ]}
            />

            <div className="space-y-2">
              <Label htmlFor="recurring-category">Category</Label>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <OptionPicker
                    id="recurring-category"
                    dataCy="recurring-category-select"
                    value={field.value}
                    onChange={field.onChange}
                    options={categoryOptions}
                    groups={[categoryGroup]}
                    placeholder="Select category"
                    title="Category"
                    description={`Choose a category for this ${type} payment.`}
                    searchPlaceholder="Search categories…"
                  />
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
          </FormCard>

          <FormCard title="Schedule">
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
              <Input id="recurring-payee" placeholder="HDFC Bank" {...register("counterParty")} />
            </div>
          </FormCard>
        </FormColumns>
      </form>

      <ResponsiveDialogFooter className="px-4 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4 md:px-6">
        <Button
          className="flex-1"
          form="recurring-form"
          type="submit"
          data-cy="recurring-save"
          disabled={!isValid || isSubmitting}
        >
          {isEditing ? "Save changes" : "Save payment"}
        </Button>
      </ResponsiveDialogFooter>
    </>
  );
}
