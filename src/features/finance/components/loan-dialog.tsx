"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { BigInput, FormCard } from "@/components/ui/form-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialogFooter } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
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
import { FieldError, POP_BODY, SaveButton } from "./form-parts";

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

/** What the loan works out to, on a slanted band under its name. */
const BAND = "mb-2 bg-tint py-3 pr-8 pl-3.5 [clip-path:polygon(0_0,100%_0,calc(100%-1.5rem)_100%,0_100%)]";

function PreviewRow({ label, value, cy }: { label: string; value: string; cy: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
      <span className="text-muted-foreground">{label}</span>
      <span data-cy={cy} className="font-semibold">{value}</span>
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
      <form id="loan-form" onSubmit={handleSubmit(submit)} className={POP_BODY}>
        <BigInput id="loan-title" data-cy="loan-title" aria-label="Loan name" placeholder="Car loan" {...register("title")} />
        <FieldError message={errors.title?.message} />
        <div className={BAND} data-cy="loan-preview" aria-live="polite">
          {preview ? (
            <>
              <p className="mb-1">
                <b className="mr-2 text-2xl" data-cy="loan-preview-emi">{formatMoney(preview.emi, currency)}</b>a month
              </p>
              <PreviewRow label="Interest" value={formatMoney(preview.totalInterest, currency)} cy="loan-preview-interest" />
              <PreviewRow label="In all" value={formatMoney(preview.totalPayable, currency)} cy="loan-preview-total" />
              <PreviewRow label={`Last of ${preview.months}`} value={preview.endDate ?? "-"} cy="loan-preview-end" />
            </>
          ) : (
            <p className="text-[0.9375rem]">Fill in the amount, interest and length to see the monthly payment.</p>
          )}
        </div>
        <FormCard title="Loan">
          <div>
            <Label htmlFor="loan-principal">Loan amount</Label>
            <Controller
              control={control}
              name="principal"
              render={({ field }) => (
                <div>
                  <CurrencyInput id="loan-principal" data-cy="loan-principal-input" hideSymbol placeholder="0" value={field.value} currency={currency} onValueChange={field.onChange} />
                </div>
              )}
            />
          </div>
          <div>
            <Label htmlFor="loan-rate">Interest, % a year</Label>
            <div>
              <Input id="loan-rate" data-cy="loan-rate" type="number" step="any" inputMode="decimal" {...register("annualRatePct")} />
              <FieldError message={errors.annualRatePct?.message} />
            </div>
          </div>
          <div>
            <Label>Charged on</Label>
            <Controller
              control={control}
              name="rateType"
              render={({ field }) => (
                <div>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger data-cy="loan-rate-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="reducing">Reducing balance</SelectItem>
                      <SelectItem value="flat">Flat rate</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            />
          </div>
          <div>
            <Label htmlFor="loan-tenure">Length</Label>
            <div>
              <Input id="loan-tenure" data-cy="loan-tenure" type="number" inputMode="numeric" {...register("tenureValue")} />
              <FieldError message={errors.tenureValue?.message} />
            </div>
          </div>
          <div>
            <Label>Counted in</Label>
            <Controller
              control={control}
              name="tenureUnit"
              render={({ field }) => (
                <div>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger data-cy="loan-tenure-unit">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="months">Months</SelectItem>
                      <SelectItem value="years">Years</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            />
          </div>
          <div>
            <Label>First payment</Label>
            <Controller
              control={control}
              name="firstEmiDate"
              render={({ field }) => (
                <div>
                  <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="loan-first-emi-date" />
                </div>
              )}
            />
          </div>
          <div>
            <Label htmlFor="loan-lender">Lender</Label>
            <Input id="loan-lender" placeholder="HDFC Bank" {...register("lender")} />
          </div>
          <div>
            <Label htmlFor="loan-emi">Your lender’s EMI</Label>
            <Input
              id="loan-emi"
              data-cy="loan-emi-input"
              type="number"
              step="any"
              inputMode="decimal"
              placeholder={preview ? `Worked out: ${preview.calculated}` : "Worked out for you"}
              {...register("emiAmount")}
            />
          </div>
        </FormCard>
      </form>

      <ResponsiveDialogFooter>
        <SaveButton form="loan-form" data-cy="loan-save" disabled={!isValid || !preview || isSubmitting}>Save loan</SaveButton>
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
      <form id="quick-loan-form" onSubmit={handleSubmit(submit)} className={POP_BODY}>
        <BigInput id="quick-title" data-cy="quick-title" aria-label="Loan name" placeholder="KreditBee" {...register("title")} />
        <FieldError message={errors.title?.message} />
        <div className={BAND} data-cy="quick-preview" aria-live="polite">
          {read.ready ? (
            <>
              <p className="mb-1">
                <b className="mr-2 text-2xl" data-cy="quick-preview-total">{formatMoney(read.total, currency)}</b>left to pay
              </p>
              <PreviewRow label="Instalments left" value={String(read.instalments)} cy="quick-preview-count" />
              <PreviewRow label="Last one" value={read.last} cy="quick-preview-last" />
              {read.parsed && <PreviewRow label="Understood" value={`${read.parsed.entries.length} instalments`} cy="quick-preview-read" />}
            </>
          ) : (
            <p className="text-[0.9375rem]">Enter the EMI and how many are left (or paste a schedule) to see what is left to pay.</p>
          )}
        </div>
        <FormCard title="Loan">
          <div>
            <Label htmlFor="quick-emi">EMI</Label>
            <Input
              id="quick-emi"
              data-cy="quick-emi"
              type="number"
              step="any"
              inputMode="decimal"
              disabled={usingSchedule}
              placeholder={usingSchedule ? "From your schedule" : "3600"}
              {...register("emi")}
            />
          </div>
          <div>
            <Label htmlFor="quick-left">Instalments left</Label>
            <Input id="quick-left" data-cy="quick-left" type="number" inputMode="numeric" disabled={usingSchedule} placeholder="4" {...register("left")} />
          </div>
          <div>
            <Label htmlFor="quick-paid">Already paid</Label>
            <Input id="quick-paid" data-cy="quick-paid" type="number" inputMode="numeric" placeholder="2" {...register("paid")} />
          </div>
          <div>
            <Label>Next payment</Label>
            <Controller
              control={control}
              name="nextEmiDate"
              render={({ field }) => (
                <div>
                  <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="quick-next-date" />
                </div>
              )}
            />
          </div>
          <div>
            <Label htmlFor="quick-lender">Lender</Label>
            <Input id="quick-lender" placeholder="To find its payments" {...register("lender")} />
          </div>
        </FormCard>

        <Button type="button" variant="ghost" className="mt-1 h-auto min-h-11 px-0 whitespace-normal" onClick={() => setShowSchedule((s) => !s)} data-cy="quick-schedule-toggle">
          {showSchedule ? "Hide the schedule" : "Amounts change month to month? Paste the schedule"}
        </Button>
        {showSchedule && (
          <>
            <Textarea data-cy="quick-schedule" aria-label="Schedule" rows={6} placeholder={"5 Jan 2027  5,520.77\n5 Feb 2027  5,520.77\n5 Mar 2027  4,062.72"} {...register("schedule")} />
            <p className="mt-1 text-[0.9375rem] text-muted-foreground">One instalment per line: the date, then the amount. Only the ones still to come.</p>
          </>
        )}
        {read.parsed && read.parsed.errors.length > 0 && (
          <ul className="mt-1 text-[0.9375rem] text-destructive" data-cy="quick-schedule-errors">
            {read.parsed.errors.slice(0, 4).map((e) => (
              <li key={e.line}>Line {e.line} could not be read: {e.text}</li>
            ))}
          </ul>
        )}
      </form>

      <ResponsiveDialogFooter>
        <SaveButton form="quick-loan-form" data-cy="quick-save" disabled={!read.ready || !v.title?.trim() || isSubmitting}>Save loan</SaveButton>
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
      <div className="shrink-0 px-5 pb-3">
        <Segments
          label="What you know"
          dataCy="loan-mode"
          value={mode}
          onValueChange={setMode}
          options={[{ value: "terms", label: "From loan terms" }, { value: "quick", label: "EMI and months left" }]}
        />
      </div>
      {mode === "terms" ? (
        <TermsBody onSave={(values) => finish({ mode: "terms", values })} />
      ) : (
        <QuickBody onSave={(values) => finish({ mode: "quick", values })} />
      )}
    </>
  );
}
