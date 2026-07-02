"use client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useFinanceStats } from "@/features/finance/hooks/useFinanceStats";
import { TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useSelector } from "react-redux";
import type { RootState } from "@/store";
import { FinanceScoreCardProps } from "../types";

export function FinanceScoreCard({ currentEmail }: FinanceScoreCardProps) {
  const { stats, isLoading } = useFinanceStats(currentEmail);
  const currency = useSelector((state: RootState) => state.app.currency);

  const formatCompact = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n);

  if (isLoading) return <Card className="relative overflow-hidden"><div className="p-6 text-sm text-muted-foreground">Loading...</div></Card>;
  if (!stats) return <Card className="relative overflow-hidden"><div className="p-6 text-sm text-muted-foreground">No data available.</div></Card>;

  const score = stats.currentMonth.savingsRate;
  const trend = stats.trend.savingsRateDelta;
  const trendPositive = trend > 0;
  const savingsRate = stats.currentMonth.savingsRate;

  return (
    <Card data-cy="finance-score-card" className="relative overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-br from-green-500/10 via-transparent to-transparent" />
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Finance Score
        </CardTitle>
        <div className="flex size-9 items-center justify-center rounded-lg bg-green-500/10">
          <Wallet className="size-5 text-green-600" />
        </div>
      </CardHeader>
      <CardContent className="relative">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-bold tracking-tight">{score}</span>
          <span className="text-lg text-muted-foreground">/100</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Badge
            variant="secondary"
            className={`${trendPositive ? "bg-green-100 text-green-700" : "bg-destructive/20 text-destructive"} gap-1`}
          >
            {trendPositive ? (
              <TrendingUp className="size-3" />
            ) : (
              <TrendingDown className="size-3" />
            )}
            {trendPositive ? "+" : ""}
            {trend}pp
          </Badge>
          <span className="text-xs text-muted-foreground">vs last month</span>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Savings rate:{" "}
          <span className="font-semibold text-foreground">{savingsRate}%</span>
        </p>
        <div className="mt-3 space-y-1.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-muted-foreground">Budget used</span>
            <span className="font-medium">{stats.currentMonth.budgetUtilization}%</span>
          </div>
          <Progress value={stats.currentMonth.budgetUtilization} className="h-1.5" />
        </div>
        <div className="grid grid-cols-3 divide-x divide-border border-t border-border -mx-6 -mb-6 mt-4">
          <div className="px-3 py-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wider mb-0.5">Income</p>
            <p className="text-xs font-semibold text-emerald-600 tabular-nums truncate">
              {formatCompact(stats.currentMonth.totalIncome)}
            </p>
          </div>
          <div className="px-3 py-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wider mb-0.5">Spent</p>
            <p className="text-xs font-semibold text-destructive tabular-nums truncate">
              {formatCompact(stats.currentMonth.totalExpense)}
            </p>
          </div>
          <div className="px-3 py-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wider mb-0.5">Saved</p>
            <p className="text-xs font-semibold tabular-nums truncate">
              {formatCompact(Math.max(0, stats.currentMonth.totalIncome - stats.currentMonth.totalExpense))}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
