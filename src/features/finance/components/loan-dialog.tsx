"use client";

import { FormCard, FormColumns } from "@/components/ui/form-card";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CURRENCY_FIELD_PADDING, CurrencyInput, CurrencySymbol } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NavTabs } from "@/components/ui/nav-tabs";
import { ResponsiveDialogFooter } from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import {
  loanSchema,
  quickLoanSchema,
  type LoanFormValues,
  type QuickLoanFormValues,
} from "@/lib/validation/schemas/finance.schema";
import { dueDateOf, loanTotals, parseSchedule, quickLoanFields, round2, shiftMonths, validateTerms, type ScheduleEntry } from "../utils/loan";
import { anchorDayOf, todayLocal } from "../utils/recurrence";
import { formatMoney } from "../utils/money";

/** What the dialog hands back: which way the loan was entered, and the values. */
export type LoanSubmit =
  | { mode: "terms"; values: LoanFormValues }
  | {
      mode: "quick";
      values: { title: string; lender?: string; emi: number; left: number; paid: number; nextEmiDate: string; schedule?: ScheduleEntry[] };
    };

/** Months from the tenure as typed (months or years). */
export const tenureInMonths = (value: number, unit: "months" | "years") => Math.round(unit === "years" ? value * 12 : value);

const num = (s: string | undefined) => (s == null || s.trim() === "" ? NaN : Number(s.replace(/,/g, "")));

function PreviewRow({ label, value, cy, strong }: { label: string; value: string; cy: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span data-cy={cy} className={strong ? "font-semibold" : "font-medium"}>{value}</span>
    </div>
  );
}

// ─── From the loan's terms ───────────────────────────────────────────────────────────

export function TermsBody({ onSave }: { onSave: (v: LoanFormValues) => Promise<void> }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { isValid, isSubmitting, errors },
  } = useForm<LoanFormValues>({
    resolver: zodResolver(loanSchema),
    mode: "onChange",
    defaultValues: {
      title: "",
      lender: "",
      principal: 0,
      annualRatePct: 0,
      rateType: "reducing",
      tenureValue: 12,
      tenureUnit: "months",
      firstEmiDate: todayLocal(),
      emiAmount: "",
    },
  });

  const v = watch();
  // What the loan works out to, shown before saving. Nothing here is typed by the user except the EMI override.
  const preview = useMemo(() => {
    const terms = {
      principal: Number(v.principal) || 0,
      annualRatePct: Number(v.annualRatePct) || 0,
      tenureMonths: tenureInMonths(Number(v.tenureValue) || 0, v.tenureUnit),
      rateType: v.rateType,
    };
    if (validateTerms(terms)) return null;
    const override = v.emiAmount === "" || v.emiAmount == null ? undefined : Number(v.emiAmount);
    return { ...loanTotals(terms, override, v.firstEmiDate), calculated: loanTotals(terms).emi, months: terms.tenureMonths };
  }, [v.principal, v.annualRatePct, v.tenureValue, v.tenureUnit, v.rateType, v.emiAmount, v.firstEmiDate]);

  const submit = async (data: LoanFormValues) => {
    try {
      await onSave(data);
    } catch {
      return; // the screen has shown the error; keep the form open so nothing typed is lost
    }
  };

  return (
    <>
      <form id="loan-form" onSubmit={handleSubmit(submit)} className="flex-1 overflow-y-auto px-4 pb-4 pt-0 space-y-5 md:px-6">
        <FormColumns className="mt-4 max-md:mt-0">
          <FormCard title="Loan">
            <div className="space-y-2">
              <Label htmlFor="loan-title">Loan name</Label>
              <Input id="loan-title" data-cy="loan-title" placeholder="Car loan" {...register("title")} />
              {errors.title && <p role="alert" className="text-xs text-destructive">{errors.title.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="loan-lender">Lender (optional)</Label>
              <Input id="loan-lender" placeholder="HDFC Bank" {...register("lender")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="loan-principal">Loan amount</Label>
              <Controller
                control={control}
                name="principal"
                render={({ field }) => (
                  <CurrencyInput id="loan-principal" data-cy="loan-principal-input" value={field.value} currency={currency} onValueChange={field.onChange} />
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="loan-rate">Interest (% a year)</Label>
                <Input id="loan-rate" data-cy="loan-rate" type="number" step="any" inputMode="decimal" {...register("annualRatePct")} />
                {errors.annualRatePct && <p role="alert" className="text-xs text-destructive">{errors.annualRatePct.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Rate type</Label>
                <Controller
                  control={control}
                  name="rateType"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger data-cy="loan-rate-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="reducing">Reducing balance</SelectItem>
                        <SelectItem value="flat">Flat rate</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="loan-tenure">Tenure</Label>
                <Input id="loan-tenure" data-cy="loan-tenure" type="number" inputMode="numeric" {...register("tenureValue")} />
                {errors.tenureValue && <p role="alert" className="text-xs text-destructive">{errors.tenureValue.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Unit</Label>
                <Controller
                  control={control}
                  name="tenureUnit"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger data-cy="loan-tenure-unit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="months">Months</SelectItem>
                        <SelectItem value="years">Years</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

          </FormCard>
          <FormCard title="Repayment">
            <div className="space-y-2">
              <Label>First EMI date</Label>
              <Controller
                control={control}
                name="firstEmiDate"
                render={({ field }) => <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="loan-first-emi-date" />}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="loan-emi">EMI from your lender (optional)</Label>
              <div className="relative">
                <CurrencySymbol currency={currency} />
                <Input
                  id="loan-emi"
                  data-cy="loan-emi-input"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  className={CURRENCY_FIELD_PADDING}
                  placeholder={preview ? `Calculated: ${preview.calculated}` : "Leave blank to calculate"}
                  {...register("emiAmount")}
                />
              </div>
              <p className="text-xs text-muted-foreground">Banks round differently. If your statement shows a different EMI, enter it and the totals follow it.</p>
            </div>

            <div className="rounded-xl border bg-muted/40 p-4 space-y-1.5" data-cy="loan-preview" aria-live="polite">
              {preview ? (
                <>
                  <PreviewRow label="Monthly EMI" value={formatMoney(preview.emi, currency)} cy="loan-preview-emi" />
                  <PreviewRow label="Total interest" value={formatMoney(preview.totalInterest, currency)} cy="loan-preview-interest" />
                  <PreviewRow label="Total payable" value={formatMoney(preview.totalPayable, currency)} cy="loan-preview-total" strong />
                  <PreviewRow label={`Last EMI (${preview.months} months)`} value={preview.endDate ?? "-"} cy="loan-preview-end" />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Fill in the amount, interest and tenure to see the EMI and total.</p>
              )}
            </div>
          </FormCard>
        </FormColumns>
      </form>

      <ResponsiveDialogFooter className="px-4 py-4 md:px-6 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
        <Button className="flex-1" form="loan-form" type="submit" data-cy="loan-save" disabled={!isValid || !preview || isSubmitting}>
          Save loan
        </Button>
      </ResponsiveDialogFooter>
    </>
  );
}

// ─── From "EMI and months left" ──────────────────────────────────────────────────────

export function QuickBody({ onSave }: { onSave: (v: Extract<LoanSubmit, { mode: "quick" }>["values"]) => Promise<void> }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const [showSchedule, setShowSchedule] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<QuickLoanFormValues>({
    resolver: zodResolver(quickLoanSchema),
    mode: "onChange",
    defaultValues: { title: "", lender: "", emi: "", left: "", paid: "", nextEmiDate: todayLocal(), schedule: "" },
  });

  const v = watch();
  const read = useMemo(() => {
    const parsed = v.schedule?.trim() ? parseSchedule(v.schedule) : null;
    const paid = Number.isFinite(num(v.paid)) ? Math.max(0, Math.floor(num(v.paid))) : 0;
    const emi = num(v.emi);
    const left = Math.floor(num(v.left));
    if (parsed) {
      if (parsed.errors.length || parsed.entries.length === 0) return { parsed, ready: false as const, paid };
      const q = quickLoanFields({ emi: 0, left: 0, paid, nextEmiDate: v.nextEmiDate, schedule: parsed.entries });
      const total = round2(parsed.entries.reduce((s, e) => s + e.amount, 0));
      return { parsed, ready: true as const, paid, total, instalments: parsed.entries.length, last: parsed.entries[parsed.entries.length - 1].date, tenure: q.tenureMonths };
    }
    if (!(emi > 0) || !(left >= 1) || paid + left > 600) return { parsed: null, ready: false as const, paid };
    const first = shiftMonths(v.nextEmiDate, -paid, anchorDayOf(v.nextEmiDate));
    return { parsed: null, ready: true as const, paid, total: round2(emi * left), instalments: left, last: dueDateOf(first, paid + left - 1, anchorDayOf(v.nextEmiDate)), tenure: paid + left, emi, left };
  }, [v.schedule, v.emi, v.left, v.paid, v.nextEmiDate]);

  const submit = async (data: QuickLoanFormValues) => {
    if (!read.ready) return;
    try {
      await onSave({
        title: data.title,
        lender: data.lender || undefined,
        emi: read.parsed ? 0 : (read as { emi: number }).emi,
        left: read.parsed ? 0 : (read as { left: number }).left,
        paid: read.paid,
        nextEmiDate: data.nextEmiDate,
        schedule: read.parsed ? read.parsed.entries : undefined,
      });
    } catch {
      return; // the screen has shown the error; keep the form open
    }
  };

  const usingSchedule = !!v.schedule?.trim();

  return (
    <>
      <form id="quick-loan-form" onSubmit={handleSubmit(submit)} className="flex-1 overflow-y-auto px-4 pb-4 pt-0 space-y-5 md:px-6">
        <FormColumns className="mt-4 max-md:mt-0">
          <FormCard title="Loan">
            <div className="space-y-2">
              <Label htmlFor="quick-title">Loan name</Label>
              <Input id="quick-title" data-cy="quick-title" placeholder="KreditBee" {...register("title")} />
              {errors.title && <p role="alert" className="text-xs text-destructive">{errors.title.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="quick-lender">Lender (optional)</Label>
              <Input id="quick-lender" placeholder="Used to find its payments in your statements" {...register("lender")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="quick-emi">EMI</Label>
              <div className="relative">
                <CurrencySymbol currency={currency} />
                <Input
                  id="quick-emi"
                  data-cy="quick-emi"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  className={CURRENCY_FIELD_PADDING}
                  disabled={usingSchedule}
                  placeholder={usingSchedule ? "Taken from your schedule" : "3600"}
                  {...register("emi")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="quick-left">Instalments left</Label>
                <Input id="quick-left" data-cy="quick-left" type="number" inputMode="numeric" disabled={usingSchedule} placeholder="4" {...register("left")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quick-paid">Already paid (optional)</Label>
                <Input id="quick-paid" data-cy="quick-paid" type="number" inputMode="numeric" placeholder="2" {...register("paid")} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Next EMI date</Label>
              <Controller
                control={control}
                name="nextEmiDate"
                render={({ field }) => <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="quick-next-date" />}
              />
            </div>

          </FormCard>
          <FormCard title="Schedule">
            <div className="space-y-2">
              <button type="button" className="text-sm text-primary underline-offset-4 hover:underline" onClick={() => setShowSchedule((s) => !s)} data-cy="quick-schedule-toggle">
                {showSchedule ? "Hide the schedule" : "Amounts change month to month? Paste the schedule"}
              </button>
              {showSchedule && (
                <>
                  <textarea
                    data-cy="quick-schedule"
                    rows={6}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
                    placeholder={"5 Jan 2027  5,520.77\n5 Feb 2027  5,520.77\n5 Mar 2027  4,062.72"}
                    {...register("schedule")}
                  />
                  <p className="text-xs text-muted-foreground">One instalment per line: the date, then the amount. Only the ones still to come.</p>
                </>
              )}
              {read.parsed && read.parsed.errors.length > 0 && (
                <ul className="text-xs text-destructive space-y-0.5" data-cy="quick-schedule-errors">
                  {read.parsed.errors.slice(0, 4).map((e) => (
                    <li key={e.line}>Line {e.line} could not be read: {e.text}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border bg-muted/40 p-4 space-y-1.5" data-cy="quick-preview" aria-live="polite">
              {read.ready ? (
                <>
                  <PreviewRow label="Left to pay" value={formatMoney(read.total, currency)} cy="quick-preview-total" strong />
                  <PreviewRow label="Instalments left" value={String(read.instalments)} cy="quick-preview-count" />
                  <PreviewRow label="Last EMI" value={read.last} cy="quick-preview-last" />
                  {read.parsed && <PreviewRow label="Understood" value={`${read.parsed.entries.length} instalments`} cy="quick-preview-read" />}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Enter the EMI and how many are left (or paste a schedule) to see what is left to pay.</p>
              )}
            </div>
          </FormCard>
        </FormColumns>
      </form>

      <ResponsiveDialogFooter className="px-4 py-4 md:px-6 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
        <Button className="flex-1" form="quick-loan-form" type="submit" data-cy="quick-save" disabled={!read.ready || !v.title?.trim() || isSubmitting}>
          Save loan
        </Button>
      </ResponsiveDialogFooter>
    </>
  );
}

/**
 * The loan form for the commitment page (`CommitmentDialog`): a switch between
 * entering the loan's terms or just the EMI and months left, then that form.
 * Presentational: the screen saves it (loan and its EMI reminder) and shows the toast.
 */
export function LoanBody({ onSave, onDone }: { onSave: (data: LoanSubmit) => Promise<void>; onDone: () => void }) {
  const [mode, setMode] = useState<"terms" | "quick">("terms");
  const finish = async (data: LoanSubmit) => {
    await onSave(data);
    onDone();
  };

  return (
    <>
      <div className="shrink-0 px-4 pb-3 md:px-6">
        <NavTabs
          fullWidth
          value={mode}
          onValueChange={setMode}
          tabs={[
            { value: "terms" as const, label: <span data-cy="loan-mode-terms">From loan terms</span> },
            { value: "quick" as const, label: <span data-cy="loan-mode-quick">EMI and months left</span> },
          ]}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "terms"
            ? "Enter the amount, interest and tenure. The EMI, total payable and progress are worked out for you."
            : "Enter what you know: the EMI and how many are left. No interest is guessed."}
        </p>
      </div>
      {mode === "terms" ? (
        <TermsBody onSave={(values) => finish({ mode: "terms", values })} />
      ) : (
        <QuickBody onSave={(values) => finish({ mode: "quick", values })} />
      )}
    </>
  );
}
