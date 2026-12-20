"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { MetricCardProps } from "../types";

export function MetricCard({
  title,
  value,
  target,
  icon: Icon,
  color,
  history = [],
  dayLabels = [],
  format = (v) => v.toLocaleString(),
  higherIsBetter,
}: MetricCardProps) {
  const logged = history.filter((v): v is number => v !== null);
  const hasTrend = logged.length >= 2;

  const today = history.length > 0 ? history[history.length - 1] : null;
  const others = history.slice(0, -1).filter((v): v is number => v !== null);
  const baseline = others.length > 0 ? others.reduce((a, b) => a + b, 0) / others.length : null;
  const change =
    today !== null && baseline !== null && baseline > 0
      ? Math.round(((today - baseline) / baseline) * 100)
      : null;
  const max = logged.length > 0 ? Math.max(...logged) : 0;

  const good =
    change === null || change === 0 || higherIsBetter === undefined
      ? null
      : (change > 0) === higherIsBetter;

  const chartLabel = `${title} per day: ${history
    .map((v, i) => `${i === history.length - 1 ? "today" : (dayLabels[i] ?? i + 1)} ${v === null ? "not logged" : format(v)}`)
    .join("; ")}`;

  return (
    <Card className="card-tint rounded-3xl overflow-hidden" data-cy="metric-card">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-medium tracking-tight">
            <Icon className={cn("size-4", color)} aria-hidden="true" />
            {title}
          </h3>
          <Badge variant="neutral">Last 7 days</Badge>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-3xl font-medium tracking-tight tabular-nums">{value}</div>
            {baseline !== null && (
              <span className="text-xs text-muted-foreground tabular-nums">
                Average of the other days: {format(Math.round(baseline * 10) / 10)}
              </span>
            )}
          </div>
          {change !== null && (
            <span
              className={cn(
                "text-sm font-medium tabular-nums",
                good === true && "text-success",
                good === false && "text-destructive",
                good === null && "text-muted-foreground",
              )}
            >
              <span aria-hidden="true">{change > 0 ? "▲" : change < 0 ? "▼" : "–"} </span>
              {change > 0 ? "Up" : change < 0 ? "Down" : "Level"} {Math.abs(change)}%
            </span>
          )}
        </div>

        {hasTrend ? (
          <div
            role="img"
            aria-label={chartLabel}
            className="grid h-24 grid-cols-7 items-end gap-2"
            data-cy="metric-strip"
          >
            {history.map((v, i) => {
              const isToday = i === history.length - 1;
              return (
                <div key={i} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={cn(
                        "w-full rounded-md",
                        isToday ? "bg-linear-to-b from-(--ring-from) to-(--ring-to)" : "bg-foreground/15",
                      )}
                      style={{ height: v !== null && max > 0 ? `${Math.max(6, Math.round((v / max) * 100))}%` : "4%" }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">{isToday ? "Today" : dayLabels[i]}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Log a few more days to see the trend</p>
        )}

        <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
          <span>Max {format(max)}</span>
          <span>{target}</span>
        </div>
      </CardContent>
    </Card>
  );
}
