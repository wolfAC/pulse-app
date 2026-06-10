"use client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFinanceStats } from "@/features/finance/hooks/useFinanceStats";
import { TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useMemo } from "react";
import { FinanceScoreCardProps } from "../types";

export function FinanceScoreCard({ currentEmail }: FinanceScoreCardProps) {
  const { stats, isLoading } = useFinanceStats(currentEmail);

  if (isLoading) return <Card className="relative overflow-hidden"><div className="p-6 text-sm text-muted-foreground">Loading...</div></Card>;
  if (!stats) return <Card className="relative overflow-hidden"><div className="p-6 text-sm text-muted-foreground">No data available.</div></Card>;

  const score = stats.currentMonth.savingsRate;
  const trend = stats.trend.savingsRateDelta;
  const trendPositive = trend > 0;
  const savingsRate = stats.currentMonth.savingsRate;

  return (
    <Card className="relative overflow-hidden">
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
          Savings rate this month:{" "}
          <span className="font-semibold text-foreground">{savingsRate}%</span>
        </p>
      </CardContent>
    </Card>
  );
}
