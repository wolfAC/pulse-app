"use client";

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
        <Skeleton className="size-9 rounded-lg shrink-0" />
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
      <div className="absolute inset-0 bg-linear-to-br from-primary/10 via-transparent to-transparent" />
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Productivity Score
        </CardTitle>
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10">
          <Zap className="size-5 text-primary" />
        </div>
      </CardHeader>
      <CardContent className="relative">
        <div className="flex items-baseline gap-2">
          <span data-cy="productivity-score" className="text-4xl font-bold tracking-tight">{score}</span>
          <span className="text-lg text-muted-foreground">/100</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Badge
            variant="secondary"
            className={`${trendPositive ? "bg-accent/20 text-accent" : "bg-destructive/20 text-destructive"} gap-1`}
          >
            <TrendingUp
              className={`size-3 ${!trendPositive && "rotate-180"}`}
            />
            {trendPositive ? "+" : ""}
            {trend}%
          </Badge>
          <span className="text-xs text-muted-foreground">vs last week</span>
        </div>
        <div className="grid grid-cols-2 divide-x divide-border border-t border-border -mx-6 -mb-6 mt-4">
          <div className="px-5 py-2.5">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Strongest</p>
            <p className="text-xs font-semibold mt-0.5 text-accent truncate">{stats.strongestMetric}</p>
          </div>
          <div className="px-5 py-2.5">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Weakest</p>
            <p className="text-xs font-semibold mt-0.5 text-muted-foreground truncate">{stats.weakestMetric}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
