"use client";

import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useSavingsGoals } from "@/features/goals/hooks/queries";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { cn } from "@/lib/utils";
import { useBudgets, useOutlook, useTransactions } from "../hooks/queries";
import { todayLocal } from "../utils/recurrence";
import { assessRisk, type RiskLevel } from "../utils/risk";

const LEVEL: Record<RiskLevel, { label: string; text: string; icon: typeof ShieldCheck }> = {
  low: { label: "Low risk", text: "text-success", icon: ShieldCheck },
  medium: { label: "Watch closely", text: "text-warning", icon: AlertTriangle },
  high: { label: "High risk", text: "text-destructive", icon: ShieldAlert },
};

/** Where the money could go wrong: cash, fixed payments, monthly cushion, budgets and savings goals. */
export function RiskSection({ currentEmail }: { currentEmail: string }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const balance = usePrefs((p) => p.cashBalance).data ?? null;
  const outlook = useOutlook(currentEmail, 3);
  const { budgets } = useBudgets({ userEmail: currentEmail });
  const { goals } = useSavingsGoals({ userEmail: currentEmail });
  const { transactions } = useTransactions({ userEmail: currentEmail, all: true });
  const today = todayLocal();

  const report = useMemo(() => {
    const month = today.slice(0, 7);
    const spent: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type !== "expense" || tx.deleted) continue;
      const d = new Date(tx.transactionDate);
      if (`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` !== month) continue;
      spent[tx.category] = (spent[tx.category] ?? 0) + tx.amount;
    }
    return assessRisk({
      outlook,
      balanceKnown: !!balance,
      budgets: budgets.filter((b) => b.month === month && !b.deleted).map((b) => ({ category: b.category, limit: b.limit, spent: spent[b.category] ?? 0 })),
      savings: goals.filter((g) => !g.deleted),
      today,
      currency,
    });
  }, [outlook, balance, budgets, goals, transactions, today, currency]);

  const meta = LEVEL[report.level];
  const Icon = meta.icon;

  return (
    <section aria-label="Risk" className="space-y-4 px-4 lg:px-6 pb-6" data-cy="risk-section">
      <Card>
        <CardHeader>
          <CardTitle className="text-[0.9375rem] font-semibold tracking-tight flex items-center gap-2">
            <Icon aria-hidden="true" className={cn("size-4", meta.text)} /> Financial risk
          </CardTitle>
          <CardDescription>Worked out from your balance, payments, budgets and savings goals</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {report.checks.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-cy="risk-empty">
              Add an income, some payments or a budget and the checks will appear here.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className={cn("text-2xl font-semibold tabular-nums", meta.text)} data-cy="risk-level">{meta.label}</p>
                <p className="text-sm text-muted-foreground" data-cy="risk-score">Risk score {report.score}/100</p>
              </div>
              <Progress value={report.score} aria-label="Risk score" />
            </>
          )}
          {!balance && (
            <p className="text-xs text-muted-foreground" data-cy="risk-no-balance">
              Save your bank balance in Commitments to check for cash shortfalls.
            </p>
          )}
        </CardContent>
      </Card>

      {report.checks.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2" data-cy="risk-checks">
          {report.checks.map((c) => {
            const m = LEVEL[c.level];
            return (
              <li key={c.id}>
                <Card data-cy={`risk-${c.id}`} data-level={c.level}>
                  <CardContent className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">{c.title}</h3>
                      <Badge variant="outline" className={cn("gap-1", m.text)}>
                        {c.level === "low" ? <CheckCircle2 aria-hidden="true" className="size-3" /> : <AlertTriangle aria-hidden="true" className="size-3" />}
                        {m.label}
                      </Badge>
                    </div>
                    <p className={cn("text-lg font-semibold tabular-nums", m.text)}>{c.value}</p>
                    <p className="text-xs text-muted-foreground">{c.detail}</p>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
