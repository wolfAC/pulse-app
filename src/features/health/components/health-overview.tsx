"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { METRICS } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/useHealth";
import {
  buildWeeklyData,
  getHealthOverviewMetrics,
  getLatestByType,
} from "@/features/health/utils";
import { cn } from "@/lib/utils";
import { TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HealthOverviewProps } from "../types";

export function HealthOverview({ userEmail }: HealthOverviewProps) {
  const { entries } = useHealth({ userEmail });

  const [selectedMetric, setSelectedMetric] = useState<(typeof METRICS)[number]>(
    METRICS[0],
  );

  const weeklyDataRaw = useMemo(() => buildWeeklyData(entries), [entries]);
  const weeklyData =
    weeklyDataRaw.length === 1
      ? [weeklyDataRaw[0], weeklyDataRaw[0]]
      : weeklyDataRaw;

  const latest = {
    sleep: getLatestByType(entries, "sleep"),
    steps: getLatestByType(entries, "steps"),
    calories: getLatestByType(entries, "calories"),
    water: getLatestByType(entries, "water"),
  };

  return (
    <div className="space-y-6 pb-4">
      {/* Metrics strip */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="grid grid-cols-4 divide-x divide-border">
            {getHealthOverviewMetrics(latest).map(
              ({ title, value, icon: Icon, color, bgColor }) => (
                <div
                  key={title}
                  className="flex flex-col items-center justify-center gap-1 p-3 text-center"
                >
                  <div
                    className={cn(
                      "flex size-7 items-center justify-center rounded-lg",
                      bgColor,
                    )}
                  >
                    <Icon className={cn("size-3.5", color)} />
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-none">
                    {title}
                  </p>
                  <p className={cn("text-base font-bold leading-tight", color)}>
                    {value}
                  </p>
                </div>
              ),
            )}
          </div>
        </CardContent>
      </Card>

      {/* Weekly Trends */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-medium">Weekly Trends</CardTitle>
          <div className="flex items-center gap-1.5 text-xs text-emerald-500">
            <TrendingUp className="size-4" />
            <span className="font-medium">Overall improving</span>
          </div>
        </CardHeader>

        <CardContent>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={weeklyData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  {METRICS.map((metric) => (
                    <linearGradient
                      key={metric.gradientId}
                      id={metric.gradientId}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor={metric.color}
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor={metric.color}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  ))}
                </defs>
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                />
                <YAxis hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                  formatter={(value: number) => [
                    selectedMetric.formatter(value),
                    selectedMetric.label,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey={selectedMetric.key}
                  stroke={selectedMetric.color}
                  strokeWidth={3}
                  fill={`url(#${selectedMetric.gradientId})`}
                  dot={{ r: 3, fill: selectedMetric.color, strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 border-t border-border pt-4">
            {METRICS.map((metric) => {
              const active = selectedMetric.key === metric.key;
              return (
                <button
                  key={metric.key}
                  type="button"
                  onClick={() => setSelectedMetric(metric)}
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-all",
                    active
                      ? "border-border bg-muted text-foreground"
                      : "border-transparent text-muted-foreground hover:bg-muted/50",
                  )}
                >
                  <div
                    className="size-3 rounded-full"
                    style={{ backgroundColor: metric.color }}
                  />
                  <span>{metric.label}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
