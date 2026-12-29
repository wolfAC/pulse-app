"use client";

import { useMemo } from "react";
import { Block, Stat } from "@/components/ui/plate-parts";
import { useSavingsGoals } from "@/features/goals/hooks/queries";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { cn } from "@/lib/utils";
import { useBudgets, useOutlook, useTransactions } from "../hooks/queries";
import { todayLocal } from "../utils/recurrence";
import { assessRisk, type RiskLevel } from "../utils/risk";

const LEVEL: Record<RiskLevel, string> = { low: "Low risk", medium: "Watch closely", high: "High risk" };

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

  return (
    <Block title="How safe is it?" data-cy="risk-section">
      {report.checks.length === 0 ? (
        <p className="py-2 text-muted-foreground" data-cy="risk-empty">
          Add an income, some payments or a budget and the checks will appear here.
        </p>
      ) : (
        <>
          <p className={cn("pb-1 text-[0.9375rem] text-muted-foreground", report.level === "high" && "text-destructive")}>
            <span data-cy="risk-level">{LEVEL[report.level]}</span>, <span data-cy="risk-score">risk score {report.score}/100</span>
          </p>
          <div data-cy="risk-checks">
            {report.checks.map((c) => (
              <Stat
                key={c.id}
                data-cy={`risk-${c.id}`}
                data-level={c.level}
                label={c.title}
                sub={c.detail}
                value={<span className={cn("text-[1.5rem] tracking-[-0.035em]", c.level === "high" && "text-destructive")}>{c.value}</span>}
              />
            ))}
          </div>
        </>
      )}
      {!balance && (
        <p className="py-2 text-[0.9375rem] text-muted-foreground" data-cy="risk-no-balance">
          Save your bank balance in Commitments to check for cash shortfalls.
        </p>
      )}
    </Block>
  );
}
