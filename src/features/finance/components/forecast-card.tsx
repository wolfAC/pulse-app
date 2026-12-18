"use client";

import { AlertTriangle, CheckCircle2, Landmark, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CURRENCY_FIELD_PADDING, CurrencySymbol } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { Outlook } from "../utils/forecast";
import { formatMoney } from "../utils/money";

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

function Stat({ label, value, cy, tone }: { label: string; value: string; cy: string; tone?: "bad" }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("text-sm font-semibold", tone === "bad" && "text-destructive")} data-cy={cy}>{value}</p>
    </div>
  );
}

/** Everything still owed, in one place: how much, what goes out each month, and when it ends. */
export function DebtOverviewCard({ outlook, currency }: { outlook: Outlook; currency: string }) {
  const { debt } = outlook;
  const money = (n: number) => formatMoney(n, currency);
  if (debt.items.length === 0 && debt.monthlyCommitments === 0) return null;
  const perDayMonth = outlook.months.find((m) => m.leftPerDay !== null);

  return (
    <Card data-cy="debt-overview">
      <CardHeader>
        <CardTitle className="text-[0.9375rem] font-semibold tracking-tight flex items-center gap-2">
          <Landmark aria-hidden="true" className="size-4" /> What you still owe
        </CardTitle>
        <CardDescription>Loans, payments with an end date and money owed to people</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Left to pay" value={money(debt.totalLeft)} cy="debt-total" />
          <Stat label="Debt-free by" value={debt.debtFreeDate ? day(debt.debtFreeDate) : "No dated debt"} cy="debt-free-date" />
          <Stat label="Fixed payments a month" value={money(debt.monthlyCommitments)} cy="debt-monthly" />
          <Stat
            label={perDayMonth ? `Left a day after them (${monthName(perDayMonth.month)})` : "Left a day after them"}
            value={perDayMonth?.leftPerDay != null ? money(perDayMonth.leftPerDay) : "Needs an income"}
            cy="debt-left-per-day"
            tone={perDayMonth?.leftPerDay != null && perDayMonth.leftPerDay < 0 ? "bad" : undefined}
          />
        </div>

        {debt.openEnded.length > 0 && (
          <p className="text-xs text-muted-foreground" data-cy="debt-open-ended">
            No end date is set for {debt.openEnded.join(", ")}, so the date above is not the whole picture.
          </p>
        )}

        {debt.items.length > 0 && (
          <ul className="divide-y text-sm">
            {debt.items.map((i) => (
              <li key={i.title} className="flex items-center justify-between gap-3 py-1.5" data-cy="debt-item">
                <span className="truncate">{i.title}</span>
                <span className="text-muted-foreground shrink-0">
                  {i.remaining > 0 ? money(i.remaining) : "no end date"}
                  {i.endDate ? ` · ends ${day(i.endDate)}` : ""}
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
    <Card data-cy="forecast-card">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight flex items-center gap-2">
              <TrendingUp aria-hidden="true" className="size-4" /> Looking ahead
            </CardTitle>
            <CardDescription>An estimate from your recurring payments, loans and recent spending</CardDescription>
          </div>
          <div className="flex gap-1" role="radiogroup" aria-label="How far ahead">
            {[3, 6, 12].map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                role="radio"
                aria-checked={horizon === m}
                variant={horizon === m ? "default" : "outline"}
                onClick={() => onHorizonChange(m)}
                data-cy={`forecast-horizon-${m}`}
              >
                {m} months
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="forecast-balance">Money in your bank today</Label>
            <div className="relative w-44">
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
          </div>
          <Button size="sm" disabled={!Number.isFinite(parsed) || saving} onClick={() => void save(parsed)} data-cy="forecast-balance-save">
            Save balance
          </Button>
          {balance && (
            <Button size="sm" variant="ghost" disabled={saving} onClick={() => void save(null)} data-cy="forecast-balance-clear">
              Clear
            </Button>
          )}
          <p className="text-xs text-muted-foreground basis-full" data-cy="forecast-balance-note">
            {balance ? `Set to ${money(balance.amount)} on ${day(balance.asOf)}. Payments you record after that are applied automatically.` : "Set it to get warnings before a payment can't be covered. Stored on this device only."}
          </p>
        </div>

        {firstShortfall ? (
          <div className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm" role="alert" data-cy="forecast-shortfall">
            <AlertTriangle aria-hidden="true" className="size-4 mt-0.5 shrink-0 text-destructive" />
            <p>
              Your balance may fall short on <strong>{day(firstShortfall.date)}</strong> by <strong>{money(firstShortfall.shortBy)}</strong>
              {firstShortfall.causeAmount > 0 ? `: ${firstShortfall.cause} ${money(firstShortfall.causeAmount)} is due.` : `, from everyday spending.`}
            </p>
          </div>
        ) : lowestBalance ? (
          <div className="flex items-start gap-3 rounded-xl border bg-muted/40 p-3 text-sm" data-cy="forecast-ok">
            <CheckCircle2 aria-hidden="true" className="size-4 mt-0.5 shrink-0 text-success" />
            <p>Your balance should stay above zero. The lowest it gets is {money(lowestBalance.balance)} on {day(lowestBalance.date)}.</p>
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-cy="forecast-table">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="text-left py-2 font-medium">Month</th>
                <th className="text-right font-medium">Income</th>
                <th className="text-right font-medium">Fixed payments</th>
                <th className="text-right font-medium">Everyday</th>
                <th className="text-right font-medium">Left</th>
                <th className="text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {outlook.months.map((m) => (
                <tr key={m.month} className="border-t" data-cy="forecast-row" data-month={m.month}>
                  <td className="py-1.5 whitespace-nowrap">{monthName(m.month)}</td>
                  <td className="text-right" data-cy="forecast-income">{money(m.income)}</td>
                  <td className="text-right" data-cy="forecast-committed">{money(m.committed)}</td>
                  <td className="text-right text-muted-foreground" data-cy="forecast-everyday">{m.everyday > 0 ? money(m.everyday) : "-"}</td>
                  <td className={cn("text-right", m.net < 0 && "text-destructive")} data-cy="forecast-net">{money(m.net)}</td>
                  <td className={cn("text-right", m.endBalance !== null && m.endBalance < 0 && "text-destructive")} data-cy="forecast-balance">{m.endBalance === null ? "-" : money(m.endBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className="text-xs text-muted-foreground" data-cy="forecast-assumptions">
          <summary className="cursor-pointer select-none">What this assumes</summary>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            {outlook.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      </CardContent>
    </Card>
  );
}
