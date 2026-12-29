"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CURRENCY_FIELD_PADDING, CurrencySymbol } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Block, Row, Stat } from "@/components/ui/plate-parts";
import { Segments } from "@/components/ui/segments";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { cn } from "@/lib/utils";
import { useSetCashBalance } from "../hooks/mutations";
import type { Outlook } from "../utils/forecast";
import { formatMoney } from "../utils/money";
import { errorText } from "./finance-format";

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

/** Whether there is anything to show in the "what you still owe" section. */
export const hasDebtOverview = (outlook: Outlook) => outlook.debt.items.length > 0 || outlook.debt.monthlyCommitments > 0;

/** The share of a typical month's income that the fixed payments take, or null without an income. */
export function fixedShareOfIncome(outlook: Outlook): number | null {
  const income = outlook.months.find((m) => m.income > 0)?.income ?? 0;
  return income > 0 ? Math.min(100, Math.round((outlook.debt.monthlyCommitments / income) * 100)) : null;
}

/** Everything still owed, in one place: how much, what goes out each month, and when it ends. */
export function DebtOverview({ outlook, currency }: { outlook: Outlook; currency: string }) {
  const { debt } = outlook;
  const money = (n: number) => formatMoney(n, currency);
  if (!hasDebtOverview(outlook)) return null;
  const perDayMonth = outlook.months.find((m) => m.leftPerDay !== null);
  // How much of a typical month's income the fixed payments take. Without an income there is nothing to compare with.
  const share = fixedShareOfIncome(outlook);

  return (
    <Block aria-label="What you still owe" data-cy="debt-overview">
      <Stat
        label="Fixed each month"
        sub={share !== null ? `${share}% of what you earn in a month` : "Add an income to see how much of it this is"}
        value={<span data-cy="debt-monthly">{money(debt.monthlyCommitments)}</span>}
      />
      <Row title="Left to pay" value={<span data-cy="debt-total">{money(debt.totalLeft)}</span>} />
      <Row title="Debt-free by" value={<span data-cy="debt-free-date">{debt.debtFreeDate ? day(debt.debtFreeDate) : "No dated debt"}</span>} />
      <Row
        title="Left a day after them"
        sub={perDayMonth ? monthName(perDayMonth.month) : undefined}
        value={
          <span data-cy="debt-left-per-day" className={cn(perDayMonth?.leftPerDay != null && perDayMonth.leftPerDay < 0 && "text-destructive")}>
            {perDayMonth?.leftPerDay != null ? money(perDayMonth.leftPerDay) : "Needs an income"}
          </span>
        }
      />
      {debt.openEnded.length > 0 && (
        <p className="py-3 text-[0.9375rem] text-muted-foreground" data-cy="debt-open-ended">
          No end date is set for {debt.openEnded.join(", ")}, so the date above is not the whole picture.
        </p>
      )}
      {debt.items.map((i) => (
        <Row key={i.title} data-cy="debt-item" title={i.title} sub={i.endDate ? `Ends ${day(i.endDate)}` : "No end date"} value={i.remaining > 0 ? money(i.remaining) : undefined} />
      ))}
    </Block>
  );
}

/** The next months of money in and out, with a warning for the first day the balance may run short. */
export function ForecastSection({ currentEmail, outlook, currency, horizon, onHorizonChange }: {
  currentEmail: string;
  outlook: Outlook;
  currency: string;
  horizon: number;
  onHorizonChange: (months: number) => void;
}) {
  const money = (n: number) => formatMoney(n, currency);
  const balance = usePrefs((p) => p.cashBalance).data ?? null;
  const setCashBalance = useSetCashBalance();
  const [draft, setDraft] = useState("");
  const parsed = draft.trim() === "" ? NaN : Number(draft.replace(/,/g, ""));
  const { firstShortfall, lowestBalance } = outlook;
  const saving = setCashBalance.isPending;

  const save = async (amount: number | null) => {
    try {
      await setCashBalance.mutateAsync({ userEmail: currentEmail, amount });
      toast(amount === null ? { title: "Balance cleared", description: "Shortfall warnings are off until you set it again." } : { title: "Balance saved", description: `${money(amount)} is the starting point for the forecast.` });
      setDraft("");
    } catch (e) {
      toast({ variant: "destructive", title: "Could not save the balance", description: errorText(e) });
    }
  };

  return (
    <Block title="Looking ahead" data-cy="forecast-card">
      <p className="pb-3 text-[0.9375rem] text-muted-foreground">An estimate from your recurring payments, loans and recent spending</p>
      <Segments
        label="How far ahead"
        dataCy="forecast-horizon"
        value={String(horizon)}
        onValueChange={(v) => onHorizonChange(Number(v))}
        options={["3", "6", "12"].map((m) => ({ value: m, label: `${m} months` }))}
      />

      <div className="space-y-2 pt-4">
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
        <p className="text-[0.9375rem] text-muted-foreground" data-cy="forecast-balance-note">
          {balance ? `Set to ${money(balance.amount)} on ${day(balance.asOf)}. Payments you record after that are applied automatically.` : "Set it to get warnings before a payment can't be covered. Stored on this device only."}
        </p>
      </div>

      {firstShortfall ? (
        <p className="pt-4 font-semibold text-destructive" role="alert" data-cy="forecast-shortfall">
          Your balance may fall short on {day(firstShortfall.date)} by {money(firstShortfall.shortBy)}
          {firstShortfall.causeAmount > 0 ? `: ${firstShortfall.cause} ${money(firstShortfall.causeAmount)} is due.` : ", from everyday spending."}
        </p>
      ) : lowestBalance ? (
        <p className="pt-4" data-cy="forecast-ok">
          Your balance should stay above zero. The lowest it gets is {money(lowestBalance.balance)} on {day(lowestBalance.date)}.
        </p>
      ) : null}

      <div className="pt-2" data-cy="forecast-table">
        {outlook.months.map((m) => (
          <Row
            key={m.month}
            data-cy="forecast-row"
            data-month={m.month}
            title={monthName(m.month)}
            sub={
              <>
                Income <span data-cy="forecast-income">{money(m.income)}</span>, fixed <span data-cy="forecast-committed">{money(m.committed)}</span>, everyday{" "}
                <span data-cy="forecast-everyday">{m.everyday > 0 ? money(m.everyday) : "-"}</span>
              </>
            }
            value={<span data-cy="forecast-net" className={cn(m.net < 0 && "text-destructive")}>{money(m.net)}</span>}
            valueSub={
              <>
                Balance <span data-cy="forecast-balance" className={cn(m.endBalance !== null && m.endBalance < 0 && "text-destructive")}>{m.endBalance === null ? "-" : money(m.endBalance)}</span>
              </>
            }
          />
        ))}
      </div>

      <details className="text-[0.9375rem] text-muted-foreground" data-cy="forecast-assumptions">
        <summary className="cursor-pointer py-3 select-none">What this assumes</summary>
        <ul className="list-disc space-y-1 pl-5">
          {outlook.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </details>
    </Block>
  );
}
