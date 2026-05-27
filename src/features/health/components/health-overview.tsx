"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  buildWeeklyData,
  getLatestByType,
  getHealthOverviewMetrics,
} from "@/features/health/utils";
import { METRICS } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/useHealth";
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
import { MetricCard } from "./metric-card";
import { HealthOverviewProps } from "../types";
import { HealthEntry } from "@/db/types";

export function HealthOverview({
  viewMode = "grid",
  userEmail,
}: HealthOverviewProps) {
  const { entries: allEntries } = useHealth({
    userEmail: userEmail ?? undefined,
  });

  const entries = useMemo(
    () =>
      allEntries.filter(
        (e) => e.userEmail === userEmail,
      ) as unknown as HealthEntry[],
    [allEntries, userEmail],
  );
  const [selectedMetric, setSelectedMetric] = useState<
    (typeof METRICS)[number]
  >(METRICS[0]);

  const weeklyDataRaw = useMemo(() => buildWeeklyData(entries), [entries]);
  // A single point can't draw a line/area — duplicate it so Recharts renders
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
    <div className="space-y-6">
      <div
        className={
          viewMode === "grid"
            ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            : "flex flex-col gap-4"
        }
      >
        {getHealthOverviewMetrics(latest).map((metric) => (
          <MetricCard key={metric.title} {...metric} />
        ))}
      </div>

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
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-all ${
                    active
                      ? "border-border bg-muted text-foreground"
                      : "border-transparent text-muted-foreground hover:bg-muted/50"
                  }`}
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
