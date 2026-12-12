"use client";

import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePerformanceStats } from "@/features/performance/hooks/usePerformanceStats";
import { TrendingUp, Zap } from "lucide-react";
import { ProductivityScoreCardProps } from "../types";

export function ProductivityScoreCard({
  currentEmail,
}: ProductivityScoreCardProps) {
  const { stats, isLoading } = usePerformanceStats(currentEmail);

  if (isLoading) return (
    <Card className="relative overflow-hidden">
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="size-9 rounded-xl shrink-0" />
      </CardHeader>
      <CardContent className="relative space-y-3">
        <div className="flex items-baseline gap-2">
          <Skeleton className="h-10 w-16" />
          <Skeleton className="h-6 w-12" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-4 w-48" />
      </CardContent>
    </Card>
  );
  if (!stats) return <Card className="relative overflow-hidden"><div className="p-6 text-sm text-muted-foreground">No data available.</div></Card>;

  const score = stats.latestScore;
  const trend = stats.trend;
  const trendPositive = trend > 0;

  return (
    <Card data-cy="productivity-score-card" className="relative overflow-hidden">
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">
          Productivity Score
        </CardTitle>
        <div className="icon-tile size-9 rounded-xl">
          <Zap className="size-5 text-primary-emphasis" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent className="relative">
        <div className="flex items-baseline gap-2">
          <span data-cy="productivity-score" className="text-4xl font-semibold tracking-tight tabular-nums">{score}</span>
          <span className="text-lg text-muted-foreground">/100</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Badge
            variant="secondary"
            className={`${trendPositive ? "bg-success/12 text-success" : "bg-destructive/12 text-destructive"} gap-1`}
          >
            <TrendingUp
              className={`size-3 ${!trendPositive && "rotate-180"}`}
              aria-hidden="true"
            />
            {trendPositive ? "+" : ""}
            {trend}%
          </Badge>
          <span className="text-xs text-muted-foreground">vs last week</span>
        </div>
        <div className="grid grid-cols-2 divide-x divide-border border-t border-border -mx-6 -mb-6 mt-4">
          <div className="px-5 py-2.5">
            <p className="text-xs font-medium text-muted-foreground">Strongest</p>
            <p className="text-xs font-semibold mt-0.5 text-success truncate">{stats.strongestMetric}</p>
          </div>
          <div className="px-5 py-2.5">
            <p className="text-xs font-medium text-muted-foreground">Weakest</p>
            <p className="text-xs font-semibold mt-0.5 text-muted-foreground truncate">{stats.weakestMetric}</p>
          </div>
        </div>
        <div className="mt-3">
          <AskAiLink domain="performance" question="Why did my score change?" />
        </div>
      </CardContent>
    </Card>
  );
}
