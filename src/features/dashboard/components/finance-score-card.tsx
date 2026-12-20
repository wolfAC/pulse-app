"use client";
import Link from "next/link";
import { AlertTriangle, Check, Wallet } from "lucide-react";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Ring } from "@/components/ui/ring";
import { Skeleton } from "@/components/ui/skeleton";
import { useFinanceStats } from "@/features/finance/hooks/useFinanceStats";
import { useBudgets } from "@/features/finance/hooks/queries";
import { FinanceScoreCardProps } from "../types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";

const FIGURE_CLASS = "text-sm font-medium tabular-nums truncate";

export function FinanceScoreCard({ currentEmail }: FinanceScoreCardProps) {
  const { stats, isLoading } = useFinanceStats(currentEmail);
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const { budgets } = useBudgets({ userEmail: currentEmail, month: monthKey });

  const formatCompact = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n);

  if (isLoading) {
    return (
      <Card data-cy="finance-score-card" className="card-tint relative gap-0 overflow-hidden rounded-3xl p-6" aria-busy="true">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-6.5 w-20 rounded-full" />
        </div>
        <div className="mt-4 flex items-center gap-4">
          <Skeleton className="size-26 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-32" />
          </div>
        </div>
        <Skeleton className="mt-4 h-10 w-full" />
      </Card>
    );
  }
  if (!stats) {
    return (
      <Card data-cy="finance-score-card" className="card-tint relative gap-0 overflow-hidden rounded-3xl p-6">
        <div className="flex items-center gap-2 text-base font-medium">
          <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />
          Spending
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Add a transaction to see how this month is going.</p>
        <Link href="/finance/transaction/add" className={`${buttonVariants({ variant: "outline" })} mt-4 w-fit`}>
          Add transaction
        </Link>
      </Card>
    );
  }

  const month = now.toLocaleDateString(undefined, { month: "long" });
  const utilization = stats.currentMonth.budgetUtilization;
  // What went into savings and investments is kept, so it is shown on its own and not as spent.
  const invested = stats.currentMonth.invested ?? 0;
  const spent = stats.currentMonth.totalExpense - invested;
  const income = stats.currentMonth.totalIncome;
  const saved = Math.max(0, income - spent);

  const budgetTotal = budgets.reduce((sum, b) => sum + b.limit, 0);
  const hasBudget = budgetTotal > 0;
  // The worker only reports the percentage, so what the budgets have used is rebuilt from it.
  const budgetSpent = (budgetTotal * utilization) / 100;
  const left = budgetTotal - budgetSpent;
  const daysToGo = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  const near = utilization >= 80;

  return (
    <Card data-cy="finance-score-card" className="card-tint relative gap-0 overflow-hidden rounded-3xl p-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 text-base font-medium">
          <Wallet className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">Spending · {month}</span>
        </h3>
        {hasBudget &&
          (near ? (
            <Badge variant="warning" data-cy="finance-score-status">
              <AlertTriangle aria-hidden="true" />
              Near limit
            </Badge>
          ) : (
            <Badge variant="success" data-cy="finance-score-status">
              <Check aria-hidden="true" />
              On track
            </Badge>
          ))}
      </div>

      {hasBudget ? (
        <div className="mt-4 flex items-center gap-4">
          <Ring value={utilization} label={`Budget ${utilization} percent used`}>
            <b className="text-xl font-medium tabular-nums">{utilization}%</b>
            <span className="text-xs text-muted-foreground">used</span>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">Left this month</p>
            <p className="text-2xl font-medium tabular-nums" data-cy="finance-score-left">
              {formatCompact(left)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              of {formatCompact(budgetTotal)} · {daysToGo} {daysToGo === 1 ? "day" : "days"} to go
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-muted-foreground">No budget set for {month}, so there is no limit to track yet.</p>
          <Link href="/finance/budget/add" className={`${buttonVariants({ variant: "outline" })} w-fit`}>
            Set a budget
          </Link>
        </div>
      )}

      <div className={`mt-4 grid ${invested > 0 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"} gap-3 border-t border-border pt-3`}>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Income</p>
          <p className={`${FIGURE_CLASS} text-success`}>{formatCompact(income)}</p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Spent</p>
          <p className={`${FIGURE_CLASS} text-destructive`}>{formatCompact(spent)}</p>
        </div>
        {invested > 0 && (
          <div className="min-w-0" data-cy="finance-score-invested">
            <p className="text-xs text-muted-foreground">Invested</p>
            <p className={`${FIGURE_CLASS} text-primary-emphasis`}>{formatCompact(invested)}</p>
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Saved</p>
          <p className={FIGURE_CLASS}>{formatCompact(saved)}</p>
        </div>
      </div>
      <div className="mt-3">
        <AskAiLink domain="finance" question="Why is my savings rate changing?" />
      </div>
    </Card>
  );
}
