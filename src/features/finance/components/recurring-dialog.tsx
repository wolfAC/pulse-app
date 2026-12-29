"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Tag } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { BigInput, FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionPicker, type PickerOption } from "@/components/ui/option-picker";
import { ResponsiveDialogFooter } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { recurringSchema, type RecurringFormValues } from "@/lib/validation/schemas/finance.schema";
import type { RecurringTransaction } from "@/db/types";
import { categories } from "../constants";
import { FREQUENCY_LABELS, todayLocal, type Frequency } from "../utils/recurrence";
import { CATEGORY_ICONS } from "../utils/category-icons";
import { FieldError, POP_BODY, SaveButton } from "./form-parts";

export interface RecurringBodyProps {
  /** Set to edit an existing payment. */
  item?: RecurringTransaction;
  onSave: (data: RecurringFormValues) => Promise<void>;
  /** Called after a successful save, to close the page. */
  onDone: () => void;
}

/**
 * The recurring-payment form and its footer, for `CommitmentDialog`. Presentational: the screen saves it and shows the toast.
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
      <form id="recurring-form" onSubmit={handleSubmit(submit)} className={POP_BODY}>
        <BigInput id="recurring-title" data-cy="recurring-title" aria-label="Name" placeholder="Netflix" {...register("title")} />
        <FieldError message={errors.title?.message} />
        <FormCard title="Payment">
          <div>
            <Label htmlFor="recurring-amount">Amount ({currency})</Label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <div>
                  <CurrencyInput id="recurring-amount" data-cy="recurring-amount-input" hideSymbol placeholder="0" value={field.value} currency={currency} onValueChange={field.onChange} />
                  <FieldError message={field.value ? errors.amount?.message : undefined} />
                </div>
              )}
            />
          </div>
          <div data-slot="plain" className="py-2">
            <Segments
              label="Type"
              dataCy="recurring-type"
              value={type}
              onValueChange={(t) => {
                setValue("type", t, { shouldValidate: true });
                setValue("category", "", { shouldValidate: true });
              }}
              options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }]}
            />
          </div>
          <div>
            <Label htmlFor="recurring-category">Category</Label>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <div>
                  <OptionPicker
                    id="recurring-category"
                    dataCy="recurring-category-select"
                  className="border-0 bg-transparent! px-0 text-right font-semibold [&>svg:first-child]:hidden"
                    value={field.value}
                    onChange={field.onChange}
                    options={categoryOptions}
                    groups={[categoryGroup]}
                    placeholder="Pick one"
                    title="Which category?"
                    description={`Choose a category for this ${type} payment.`}
                    searchPlaceholder="Search categories…"
                  />
                </div>
              )}
            />
          </div>
          <div>
            <Label htmlFor="recurring-payee">{type === "income" ? "From" : "To"}</Label>
            <Input id="recurring-payee" placeholder="HDFC Bank" {...register("counterParty")} />
          </div>
          <div>
            <Label>Repeats</Label>
            <Controller
              control={control}
              name="frequency"
              render={({ field }) => (
                <div>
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
                </div>
              )}
            />
          </div>
          <div>
            <Label>{isEditing ? "Next on" : "First on"}</Label>
            <Controller
              control={control}
              name="startDate"
              render={({ field }) => (
                <div>
                  <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="recurring-start-date" />
                </div>
              )}
            />
          </div>
        </FormCard>
      </form>

      <ResponsiveDialogFooter>
        <SaveButton form="recurring-form" data-cy="recurring-save" disabled={!isValid || isSubmitting}>
          {isEditing ? "Save changes" : "Save payment"}
        </SaveButton>
      </ResponsiveDialogFooter>
    </>
  );
}
