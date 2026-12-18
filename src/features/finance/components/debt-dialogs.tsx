"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, Users } from "lucide-react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormCard, FormColumns } from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import type { Debt, Transaction } from "@/db/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { debtSchema, splitSchema, type DebtFormValues, type SplitFormValues } from "@/lib/validation/schemas/finance.schema";
import { equalShares, validateShares, type Share } from "../utils/debts";
import { formatMoney } from "../utils/money";
import { todayLocal } from "../utils/recurrence";

// ─── Add money owed ───────────────────────────────────────────────────────────────────

export interface DebtDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which way round the dialog opens (the section has a button for each) */
  defaultDirection?: "owed_to_me" | "i_owe";
  onSave: (data: DebtFormValues) => Promise<void>;
}

function DebtDialogInner({ open, onOpenChange, defaultDirection = "owed_to_me", onSave }: DebtDialogProps) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { isValid, isSubmitting, errors },
  } = useForm<DebtFormValues>({
    resolver: zodResolver(debtSchema),
    mode: "onChange",
    defaultValues: { person: "", direction: defaultDirection, amount: 0, reason: "", date: todayLocal() },
  });
  const direction = watch("direction");
  const isNarrow = useIsMobile();

  const submit = async (data: DebtFormValues) => {
    try {
      await onSave(data);
    } catch {
      return; // the screen has shown the error; keep the form open
    }
    onOpenChange(false);
  };

  // They owe me / I owe them as a tab switch: beside the title on a wide screen, above the form on a phone.
  const tabsNav = (
    <NavTabs
      value={direction}
      onValueChange={(value) => setValue("direction", value, { shouldValidate: true })}
      fullWidthOnMobile
      tabs={[
        { value: "owed_to_me" as const, label: <span data-cy="debt-direction-owed_to_me">They owe me</span> },
        { value: "i_owe" as const, label: <span data-cy="debt-direction-i_owe">I owe them</span> },
      ]}
    />
  );

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0" data-cy="debt-dialog">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b" actions={!isNarrow ? tabsNav : undefined}>
          <DialogTitle>Add money owed</DialogTitle>
          <DialogDescription>Money you lent, or money you borrowed. Payments you link to it later count it down.</DialogDescription>
        </ResponsiveDialogHeader>

        {isNarrow && <div className="shrink-0 px-4 pb-4">{tabsNav}</div>}

        <form id="debt-form" onSubmit={handleSubmit(submit)} className="flex-1 overflow-y-auto px-4 pb-4 pt-0 space-y-5 md:px-6">
          <FormColumns className="mt-4 max-md:mt-0">
            <FormCard title="Who">
              <div className="space-y-2">
                <Label htmlFor="debt-person">Person</Label>
                <Input id="debt-person" data-cy="debt-person" placeholder="Aditya" {...register("person")} />
                {errors.person && <p role="alert" className="text-xs text-destructive">{errors.person.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="debt-amount">Amount</Label>
                <Controller
                  control={control}
                  name="amount"
                  render={({ field }) => <CurrencyInput id="debt-amount" data-cy="debt-amount-input" value={field.value} currency={currency} onValueChange={field.onChange} />}
                />
              </div>
            </FormCard>

            <FormCard title="Details">
              <div className="space-y-2">
                <Label htmlFor="debt-reason">What it was for (optional)</Label>
                <Input id="debt-reason" data-cy="debt-reason" placeholder="borrowed in March" {...register("reason")} />
              </div>

              <div className="space-y-2">
                <Label>Date</Label>
                <Controller control={control} name="date" render={({ field }) => <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="debt-date" />} />
              </div>
            </FormCard>
          </FormColumns>
        </form>

        <ResponsiveDialogFooter className="px-4 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4 md:px-6">
          <Button className="flex-1" form="debt-form" type="submit" data-cy="debt-save" disabled={!isValid || isSubmitting}>
            Save
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Add money lent or borrowed. Presentational: the screen saves it and shows the toast. */
export function DebtDialog(props: DebtDialogProps) {
  return <DebtDialogInner key={`${props.open}-${props.defaultDirection}`} {...props} />;
}

// ─── Record a payment against a debt ─────────────────────────────────────────────────

interface PaymentValues {
  amount: number;
  date: string;
}

export interface RecordDebtPaymentDialogProps {
  /** The debt being paid; the dialog is closed when this is null. */
  debt: Debt | null;
  /** What is still owed on it */
  remaining: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: (debt: Debt, values: PaymentValues) => Promise<void>;
}

function RecordForm({ debt, remaining, onOpenChange, onConfirm }: Omit<RecordDebtPaymentDialogProps, "debt"> & { debt: Debt }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const { control, handleSubmit, watch, formState: { isSubmitting } } = useForm<PaymentValues>({ defaultValues: { amount: remaining, date: todayLocal() } });
  const amount = watch("amount");
  const owed = debt.direction === "owed_to_me";

  const submit = async (values: PaymentValues) => {
    try {
      await onConfirm(debt, values);
    } catch {
      return;
    }
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-md flex flex-col p-0 gap-0" data-cy="debt-payment-dialog">
        <ResponsiveDialogHeader className="items-center shrink-0 border-b border-border px-6 pt-4 pb-4 text-center!">
          <DialogTitle>{owed ? `${debt.person} paid you` : `You paid ${debt.person}`}</DialogTitle>
          <DialogDescription>
            {formatMoney(remaining, currency)} is still {owed ? "owed to you" : "owed by you"}. This is saved as {owed ? "money in" : "money out"} and counted against it.
          </DialogDescription>
        </ResponsiveDialogHeader>
        <form id="debt-payment-form" onSubmit={handleSubmit(submit)} className="px-6 py-4 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="debt-pay-amount">Amount</Label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => <CurrencyInput id="debt-pay-amount" data-cy="debt-pay-amount" value={field.value} currency={currency} onValueChange={field.onChange} />}
            />
          </div>
          <div className="space-y-2">
            <Label>Date</Label>
            <Controller control={control} name="date" render={({ field }) => <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="debt-pay-date" />} />
          </div>
        </form>
        <ResponsiveDialogFooter className="px-6 py-4 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="flex-1" form="debt-payment-form" type="submit" data-cy="debt-pay-confirm" disabled={!(amount > 0) || isSubmitting}>
            Record payment
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Records a payment against a debt. Presentational: the screen saves it. */
export function RecordDebtPaymentDialog({ debt, ...rest }: RecordDebtPaymentDialogProps) {
  if (!debt) return null;
  return <RecordForm key={debt.id} debt={debt} {...rest} />;
}

// ─── Split an expense ──────────────────────────────────────────────────────────────────

export interface SplitExpenseDialogProps {
  /** The expense being split; the dialog is closed when this is null. */
  expense: Transaction | null;
  /** What others already owe on it from an earlier split */
  alreadyShared: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: (expense: Transaction, shares: Share[]) => Promise<void>;
}

function SplitForm({ expense, alreadyShared, onOpenChange, onConfirm }: Omit<SplitExpenseDialogProps, "expense"> & { expense: Transaction }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const total = expense.amount - alreadyShared;
  const { control, register, handleSubmit, watch, setValue, formState: { isValid, isSubmitting, errors } } = useForm<SplitFormValues>({
    resolver: zodResolver(splitSchema),
    mode: "onChange",
    defaultValues: { shares: [{ person: "", amount: 0 }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "shares" });
  const shares = watch("shares");

  const check = validateShares(total, shares.map((s) => ({ person: s.person ?? "", amount: Number(s.amount) || 0 })));
  const yourShare = check.ok ? check.yourShare : null;

  /** Fills every amount with an equal split between the user and the people named so far. */
  const splitEvenly = () => {
    const people = shares.map((s) => s.person?.trim()).filter(Boolean);
    if (people.length === 0) return;
    const even = equalShares(total, people);
    shares.forEach((s, i) => {
      if (s.person?.trim()) setValue(`shares.${i}.amount`, even.shares[people.indexOf(s.person.trim())]?.amount ?? 0, { shouldValidate: true });
    });
  };

  const submit = async (data: SplitFormValues) => {
    try {
      await onConfirm(expense, data.shares.map((s) => ({ person: s.person.trim(), amount: Number(s.amount) })));
    } catch {
      return; // the screen has shown the error; keep the form open
    }
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col max-h-[90vh] md:max-h-[72vh] p-0 gap-0" data-cy="split-dialog">
        <ResponsiveDialogHeader className="items-center shrink-0 border-b border-border px-6 pt-4 pb-4 text-center!">
          <DialogTitle className="flex items-center justify-center gap-2"><Users aria-hidden="true" className="size-4" /> Split this expense</DialogTitle>
          <DialogDescription>
            You paid {formatMoney(expense.amount, currency)} for {expense.counterParty || expense.note || expense.category}. Add what each person owes you; their payments back are linked to it later.
            {alreadyShared > 0 && ` ${formatMoney(alreadyShared, currency)} is already split off.`}
          </DialogDescription>
        </ResponsiveDialogHeader>

        <form id="split-form" onSubmit={handleSubmit(submit)} className="flex-1 overflow-y-auto px-6 py-4 space-y-4 [--fc-top:-1rem]">
          {fields.map((field, i) => (
            <div key={field.id} className="grid grid-cols-[1fr_9rem_auto] items-start gap-2" data-cy="split-row">
              <div className="space-y-1">
                <Label className="sr-only" htmlFor={`split-person-${i}`}>Person {i + 1}</Label>
                <Input id={`split-person-${i}`} data-cy="split-person" placeholder="Name" {...register(`shares.${i}.person`)} />
              </div>
              <Controller
                control={control}
                name={`shares.${i}.amount`}
                render={({ field: f }) => <CurrencyInput data-cy="split-amount" aria-label={`Amount ${i + 1}`} value={Number(f.value) || 0} currency={currency} onValueChange={f.onChange} />}
              />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove person ${i + 1}`} disabled={fields.length === 1} onClick={() => remove(i)} data-cy="split-remove">
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            </div>
          ))}
          {errors.shares?.message && <p role="alert" className="text-xs text-destructive">{errors.shares.message}</p>}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => append({ person: "", amount: 0 })} data-cy="split-add">
              <Plus aria-hidden="true" className="size-4" /> Add person
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={splitEvenly} data-cy="split-even">
              Split evenly with me
            </Button>
          </div>

          <div className="rounded-xl border bg-muted/40 p-4 space-y-1.5 text-sm" aria-live="polite" data-cy="split-summary">
            {check.ok ? (
              <>
                <div className="flex justify-between"><span className="text-muted-foreground">Others owe you</span><span data-cy="split-others">{formatMoney(total - check.yourShare, currency)}</span></div>
                <div className="flex justify-between font-semibold"><span>Your share</span><span data-cy="split-yours">{formatMoney(check.yourShare, currency)}</span></div>
              </>
            ) : (
              <p className="text-muted-foreground" data-cy="split-error">{check.error}</p>
            )}
          </div>
        </form>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="flex-1" form="split-form" type="submit" data-cy="split-save" disabled={!isValid || yourShare === null || isSubmitting}>
            Save split
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Splits an expense you paid between you and other people. Presentational: the screen saves it. */
export function SplitExpenseDialog({ expense, ...rest }: SplitExpenseDialogProps) {
  if (!expense) return null;
  return <SplitForm key={expense.id} expense={expense} {...rest} />;
}
