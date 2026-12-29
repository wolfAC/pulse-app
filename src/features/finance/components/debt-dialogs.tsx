"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Split, X } from "lucide-react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BigInput, FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import type { Debt, Transaction } from "@/db/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { debtSchema, splitSchema, type DebtFormValues, type SplitFormValues } from "@/lib/validation/schemas/finance.schema";
import { equalShares, validateShares, type Share } from "../utils/debts";
import { formatMoney } from "../utils/money";
import { todayLocal } from "../utils/recurrence";
import { AmountInput, FieldError, POP_BODY, SaveButton } from "./form-parts";

// ─── Add money owed ───────────────────────────────────────────────────────────────────

export interface DebtDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which way round the dialog opens (the section has a button for each) */
  defaultDirection?: "owed_to_me" | "i_owe";
  /** Resolves to the new record's id. */
  onSave: (data: DebtFormValues) => Promise<string>;
  /** Saved and the payment that started it is wanted: go and pick it. */
  onPickOrigin: (debtId: string) => void;
}

function DebtDialogInner({ open, onOpenChange, defaultDirection = "owed_to_me", onSave, onPickOrigin }: DebtDialogProps) {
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

  const submit = (pickOrigin: boolean) => handleSubmit(async (data: DebtFormValues) => {
    let id: string;
    try {
      id = await onSave(data);
    } catch {
      return; // the screen has shown the error; keep the form open
    }
    if (pickOrigin) onPickOrigin(id);
    else onOpenChange(false);
  });

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage plates={direction === "i_owe" ? "pale-navy" : "blue-pale"}>
      <ResponsiveDialogContent data-cy="debt-dialog">
        <ResponsiveDialogHeader
          actions={
            <Segments
              label="Which way round"
              dataCy="debt-direction"
              value={direction}
              onValueChange={(value) => setValue("direction", value, { shouldValidate: true })}
              options={[{ value: "owed_to_me", label: "They owe me" }, { value: "i_owe", label: "I owe them" }]}
              className="h-9 w-56"
            />
          }
        >
          <DialogTitle>{direction === "i_owe" ? "Who do you owe?" : "Who owes you?"}</DialogTitle>
          <DialogDescription>Money you lent, or money you borrowed. Payments you link to it later count it down.</DialogDescription>
        </ResponsiveDialogHeader>

        <form id="debt-form" onSubmit={submit(false)} className={POP_BODY}>
          <BigInput id="debt-person" data-cy="debt-person" aria-label="Person" placeholder="Name" {...register("person")} />
          <FieldError message={errors.person?.message} />
          <FormCard>
            <div>
              <Label htmlFor="debt-amount">Amount ({currency})</Label>
              <Controller
                control={control}
                name="amount"
                render={({ field }) => (
                  <div>
                    <CurrencyInput id="debt-amount" data-cy="debt-amount-input" hideSymbol placeholder="0" value={field.value} currency={currency} onValueChange={field.onChange} />
                  </div>
                )}
              />
            </div>
            <div>
              <Label htmlFor="debt-reason">For</Label>
              <Input id="debt-reason" data-cy="debt-reason" placeholder="Concert tickets" {...register("reason")} />
            </div>
            <div>
              <Label>Since</Label>
              <Controller
                control={control}
                name="date"
                render={({ field }) => (
                  <div>
                    <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="debt-date" />
                  </div>
                )}
              />
            </div>
          </FormCard>
        </form>

        <ResponsiveDialogFooter>
          <SaveButton form="debt-form" data-cy="debt-save" disabled={!isValid || isSubmitting}>Save</SaveButton>
          <Button type="button" variant="ghost" onClick={() => void submit(true)()} disabled={!isValid || isSubmitting} data-cy="debt-save-origin">
            Where did it start?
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
  /** The money is already a saved payment: pick it instead. */
  onPickSaved: (debt: Debt) => void;
}

function RecordForm({ debt, remaining, onOpenChange, onConfirm, onPickSaved }: Omit<RecordDebtPaymentDialogProps, "debt"> & { debt: Debt }) {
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
    <ResponsiveDialog open onOpenChange={onOpenChange} asPage plates="navy-pale">
      <ResponsiveDialogContent data-cy="debt-payment-dialog">
        <ResponsiveDialogHeader>
          <DialogTitle>{owed ? "How much came back?" : "How much did you pay back?"}</DialogTitle>
          <DialogDescription>Saved as {owed ? "money in" : "money out"} and counted against {debt.person}.</DialogDescription>
        </ResponsiveDialogHeader>
        <form id="debt-payment-form" onSubmit={handleSubmit(submit)} className={POP_BODY}>
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <AmountInput id="debt-pay-amount" aria-label="Amount" data-cy="debt-pay-amount" value={field.value} currency={currency} onValueChange={field.onChange} />
            )}
          />
          <p className="mb-2 text-[0.9375rem] text-muted-foreground">
            {formatMoney(remaining, currency)} still {owed ? `to come from ${debt.person}` : `to pay ${debt.person}`}
          </p>
          <FormCard>
            <div>
              <Label>On</Label>
              <Controller
                control={control}
                name="date"
                render={({ field }) => (
                  <div>
                    <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="debt-pay-date" />
                  </div>
                )}
              />
            </div>
          </FormCard>
        </form>
        <ResponsiveDialogFooter>
          <SaveButton form="debt-payment-form" data-cy="debt-pay-confirm" disabled={!(amount > 0) || isSubmitting}>Record it</SaveButton>
          <Button type="button" variant="ghost" onClick={() => onPickSaved(debt)} data-cy="debt-pay-pick">Pick a saved payment</Button>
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
    <ResponsiveDialog open onOpenChange={onOpenChange} asPage>
      <ResponsiveDialogContent data-cy="split-dialog">
        <ResponsiveDialogHeader>
          <DialogTitle>Who shares it?</DialogTitle>
          <DialogDescription>
            Add what each person owes you; their payments back are linked to it later.
          </DialogDescription>
        </ResponsiveDialogHeader>

        <form id="split-form" onSubmit={handleSubmit(submit)} className={POP_BODY}>
          <p className="text-[0.9375rem] text-muted-foreground">
            {expense.counterParty || expense.note || expense.category}, {formatMoney(expense.amount, currency)}
            {alreadyShared > 0 && `. ${formatMoney(alreadyShared, currency)} is already split off.`}
          </p>
          <div className="py-3" aria-live="polite" data-cy="split-summary">
            {check.ok ? (
              <>
                <p className="text-[3.5rem] leading-none font-bold tracking-[-0.055em]" data-cy="split-yours">{formatMoney(check.yourShare, currency)}</p>
                <p className="text-xl font-semibold">is yours</p>
                <p className="text-[0.9375rem] text-muted-foreground">Others owe you <span data-cy="split-others">{formatMoney(total - check.yourShare, currency)}</span></p>
              </>
            ) : (
              <p className="text-muted-foreground" data-cy="split-error">{check.error}</p>
            )}
          </div>
          {fields.map((field, i) => (
            <div key={field.id} className="flex items-center gap-2 border-b border-border py-2" data-cy="split-row">
              <Input className="min-w-0 flex-1" data-cy="split-person" aria-label={`Person ${i + 1}`} placeholder="Name" {...register(`shares.${i}.person`)} />
              <Controller
                control={control}
                name={`shares.${i}.amount`}
                render={({ field: f }) => <CurrencyInput containerClassName="w-32 shrink-0" data-cy="split-amount" aria-label={`Amount ${i + 1}`} value={Number(f.value) || 0} currency={currency} onValueChange={f.onChange} />}
              />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove person ${i + 1}`} disabled={fields.length === 1} onClick={() => remove(i)} data-cy="split-remove">
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>
          ))}
          <FieldError message={errors.shares?.message} />
        </form>

        <ResponsiveDialogFooter>
          <SaveButton form="split-form" icon={<Split aria-hidden="true" />} data-cy="split-save" disabled={!isValid || yourShare === null || isSubmitting}>Split it</SaveButton>
          <div className="flex justify-center gap-2">
            <Button type="button" variant="ghost" onClick={() => append({ person: "", amount: 0 })} data-cy="split-add">Add a person</Button>
            <Button type="button" variant="ghost" onClick={splitEvenly} data-cy="split-even">Split evenly with me</Button>
          </div>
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
