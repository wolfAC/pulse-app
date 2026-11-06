"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { MetricCardProps } from "../types";

export function MetricCard({
  title,
  value,
  target,
  progress,
  trend,
  icon: Icon,
  color,
}: MetricCardProps) {
  const getTrendIcon = () => {
    if (trend > 0) return <TrendingUp className="size-3" aria-hidden="true" />;
    if (trend < 0) return <TrendingDown className="size-3" aria-hidden="true" />;
    return <Minus className="size-3" aria-hidden="true" />;
  };

  const getTrendColor = () => {
    if (trend > 0) return "bg-success/12 text-success";
    if (trend < 0) return "bg-destructive/12 text-destructive";
    return "bg-foreground/[0.06] text-muted-foreground";
  };

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-4">
          <div className="icon-tile size-12 rounded-xl">
            <Icon className={cn("size-6", color)} aria-hidden="true" />
          </div>
          <div
            className={cn(
              "flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
              getTrendColor(),
            )}
          >
            {getTrendIcon()}
            <span>{Math.abs(trend)}%</span>
          </div>
        </div>

        <div className="space-y-1 mb-3">
          <p className="text-xs font-medium text-muted-foreground">
            {title}
          </p>
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          <p className="text-xs text-muted-foreground">{target}</p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium tabular-nums">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      </CardContent>
    </Card>
  );
}
