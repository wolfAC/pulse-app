"use client";

import { AlertTriangle, CheckCircle2, Info, Landmark } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CURRENCY_FIELD_PADDING, CurrencySymbol } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Ring } from "@/components/ui/ring";
import { cn } from "@/lib/utils";
import type { Outlook } from "../utils/forecast";
import { formatMoney } from "../utils/money";
import { IconTile, StatTile } from "./commitments-ui";

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

/** Whether there is anything to show in the "what you still owe" section. */
export const hasDebtOverview = (outlook: Outlook) => outlook.debt.items.length > 0 || outlook.debt.monthlyCommitments > 0;

/** The share of a typical month's income that the fixed payments take, or null without an income. */
export function fixedShareOfIncome(outlook: Outlook): number | null {
  const income = outlook.months.find((m) => m.income > 0)?.income ?? 0;
  return income > 0 ? Math.min(100, Math.round((outlook.debt.monthlyCommitments / income) * 100)) : null;
}

/** The one line for the "what you still owe" header. */
export function debtOverviewSummary(outlook: Outlook, money: (n: number) => string): string {
  const share = fixedShareOfIncome(outlook);
  const left = `${money(outlook.debt.totalLeft)} left to pay`;
  return share !== null ? `${left} · ${share}% of income` : left;
}

/** The one line for the "looking ahead" header, and whether it needs attention. */
export function forecastSummary(outlook: Outlook, horizon: number, money: (n: number) => string): { text: string; tone: "default" | "danger" } {
  if (outlook.firstShortfall) return { text: `May fall short on ${day(outlook.firstShortfall.date)} by ${money(outlook.firstShortfall.shortBy)}`, tone: "danger" };
  if (outlook.lowestBalance) return { text: `Next ${horizon} months · stays above zero`, tone: "default" };
  return { text: `Next ${horizon} months`, tone: "default" };
}

/** Everything still owed, in one place: how much, what goes out each month, and when it ends. */
export function DebtOverviewCard({ outlook, currency }: { outlook: Outlook; currency: string }) {
  const { debt } = outlook;
  const money = (n: number) => formatMoney(n, currency);
  if (!hasDebtOverview(outlook)) return null;
  const perDayMonth = outlook.months.find((m) => m.leftPerDay !== null);
  // How much of a typical month's income the fixed payments take. Without an income there is nothing to compare with.
  const share = fixedShareOfIncome(outlook);

  return (
    <Card data-cy="debt-overview" className="card-tint gap-0 rounded-3xl py-0">
      <CardContent className="space-y-5 p-5">
        <div className="flex items-center gap-4">
          {share !== null ? (
            <Ring value={share} size={92} strokeWidth={10} label={`${share} percent of your monthly income goes to fixed payments`}>
              <b className="text-xl font-semibold tabular-nums">{share}%</b>
              <span className="text-[11px] text-muted-foreground">of income</span>
            </Ring>
          ) : (
            <IconTile icon={Landmark} className="size-23 rounded-3xl [&_svg]:size-8" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">Fixed payments a month</p>
            <p className="mt-1 truncate text-2xl font-semibold tabular-nums tracking-tight" data-cy="debt-monthly">
              {money(debt.monthlyCommitments)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{share !== null ? "of what you earn in a month" : "Add an income to see how much of it this is"}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <StatTile label="Left to pay" value={money(debt.totalLeft)} cy="debt-total" />
          <StatTile label="Debt-free by" value={debt.debtFreeDate ? day(debt.debtFreeDate) : "No dated debt"} cy="debt-free-date" />
          <StatTile
            className="col-span-2"
            label={perDayMonth ? `Left a day after them (${monthName(perDayMonth.month)})` : "Left a day after them"}
            value={perDayMonth?.leftPerDay != null ? money(perDayMonth.leftPerDay) : "Needs an income"}
            cy="debt-left-per-day"
            tone={perDayMonth?.leftPerDay != null && perDayMonth.leftPerDay < 0 ? "bad" : undefined}
          />
        </div>

        {debt.openEnded.length > 0 && (
          <p className="flex items-start gap-2 rounded-2xl bg-warning/10 px-3.5 py-3 text-xs text-foreground" data-cy="debt-open-ended">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-warning" />
            <span>No end date is set for {debt.openEnded.join(", ")}, so the date above is not the whole picture.</span>
          </p>
        )}

        {debt.items.length > 0 && (
          <ul className="divide-y divide-border/60 text-sm">
            {debt.items.map((i) => (
              <li key={i.title} className="flex items-center justify-between gap-3 py-2.5" data-cy="debt-item">
                <span className="min-w-0 truncate font-medium">{i.title}</span>
                <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  <span className="block text-sm font-semibold text-foreground">{i.remaining > 0 ? money(i.remaining) : "no end date"}</span>
                  {i.endDate ? `ends ${day(i.endDate)}` : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

interface ForecastCardProps {
  outlook: Outlook;
  currency: string;
  horizon: number;
  onHorizonChange: (months: number) => void;
  /** What is saved as the balance (and the day it was set) */
  balance: { amount: number; asOf: string } | null;
  onSaveBalance: (amount: number | null) => Promise<void>;
}

function Figure({ label, value, cy, muted }: { label: string; value: string; cy: string; muted?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 truncate text-[0.8125rem] font-medium tabular-nums", muted && "text-muted-foreground")} data-cy={cy}>
        {value}
      </dd>
    </div>
  );
}

/** The next months of money in and out, with a warning for the first day the balance may run short. */
export function ForecastCard({ outlook, currency, horizon, onHorizonChange, balance, onSaveBalance }: ForecastCardProps) {
  const money = (n: number) => formatMoney(n, currency);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const parsed = draft.trim() === "" ? NaN : Number(draft.replace(/,/g, ""));
  const { firstShortfall, lowestBalance } = outlook;

  const save = async (amount: number | null) => {
    setSaving(true);
    try {
      await onSaveBalance(amount);
      setDraft("");
    } catch {
      // the screen has shown the error
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card data-cy="forecast-card" className="gap-0 rounded-3xl py-0">
      <CardContent className="space-y-5 p-5">
        <p className="text-xs text-muted-foreground">An estimate from your recurring payments, loans and recent spending</p>

        <div role="radiogroup" aria-label="How far ahead" className="grid grid-cols-3 gap-1 rounded-xl bg-foreground/6 p-1">
          {[3, 6, 12].map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={horizon === m}
              onClick={() => onHorizonChange(m)}
              data-cy={`forecast-horizon-${m}`}
              className={cn(
                "h-9 rounded-lg text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                horizon === m ? "bg-primary/18 text-primary-emphasis ring-1 ring-inset ring-primary/25 dark:bg-primary/28" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m} months
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <Label htmlFor="forecast-balance">Money in your bank today</Label>
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <CurrencySymbol currency={currency} />
              <Input
                id="forecast-balance"
                data-cy="forecast-balance-input"
                type="number"
                step="any"
                inputMode="decimal"
                className={CURRENCY_FIELD_PADDING}
                placeholder={balance ? String(balance.amount) : "5275.60"}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </div>
            <Button size="sm" disabled={!Number.isFinite(parsed) || saving} onClick={() => void save(parsed)} data-cy="forecast-balance-save">
              Save
            </Button>
            {balance && (
              <Button size="sm" variant="ghost" disabled={saving} onClick={() => void save(null)} data-cy="forecast-balance-clear">
                Clear
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground" data-cy="forecast-balance-note">
            {balance ? `Set to ${money(balance.amount)} on ${day(balance.asOf)}. Payments you record after that are applied automatically.` : "Set it to get warnings before a payment can't be covered. Stored on this device only."}
          </p>
        </div>

        {firstShortfall ? (
          <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm" role="alert" data-cy="forecast-shortfall">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
            <p>
              Your balance may fall short on <strong>{day(firstShortfall.date)}</strong> by <strong>{money(firstShortfall.shortBy)}</strong>
              {firstShortfall.causeAmount > 0 ? `: ${firstShortfall.cause} ${money(firstShortfall.causeAmount)} is due.` : `, from everyday spending.`}
            </p>
          </div>
        ) : lowestBalance ? (
          <div className="flex items-start gap-3 rounded-2xl bg-success/10 p-3.5 text-sm" data-cy="forecast-ok">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
            <p>Your balance should stay above zero. The lowest it gets is {money(lowestBalance.balance)} on {day(lowestBalance.date)}.</p>
          </div>
        ) : null}

        <ul className="space-y-2.5" data-cy="forecast-table">
          {outlook.months.map((m) => (
            <li key={m.month} className="rounded-2xl bg-foreground/4 p-3.5" data-cy="forecast-row" data-month={m.month}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">{monthName(m.month)}</p>
                <p className="text-xs text-muted-foreground">
                  Left{" "}
                  <span className={cn("ml-1 text-sm font-semibold tabular-nums text-foreground", m.net < 0 && "text-destructive")} data-cy="forecast-net">
                    {money(m.net)}
                  </span>
                </p>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-3">
                <Figure label="Income" value={money(m.income)} cy="forecast-income" />
                <Figure label="Fixed payments" value={money(m.committed)} cy="forecast-committed" />
                <Figure label="Everyday" value={m.everyday > 0 ? money(m.everyday) : "-"} cy="forecast-everyday" muted />
              </dl>
              <p className="mt-3 flex items-center justify-between gap-3 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                Balance at month end
                <span className={cn("text-[0.8125rem] font-medium tabular-nums text-foreground", m.endBalance !== null && m.endBalance < 0 && "text-destructive")} data-cy="forecast-balance">
                  {m.endBalance === null ? "-" : money(m.endBalance)}
                </span>
              </p>
            </li>
          ))}
        </ul>

        <details className="text-xs text-muted-foreground" data-cy="forecast-assumptions">
          <summary className="cursor-pointer select-none py-1">What this assumes</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {outlook.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      </CardContent>
    </Card>
  );
}
