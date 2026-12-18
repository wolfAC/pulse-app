"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { METRICS } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/queries";
import {
  buildWeeklyData,
  getHealthOverviewMetrics,
  getLatestByType,
} from "@/features/health/utils";
import { MONTH_NAMES } from "@/lib/constants/app.constants";
import { cn } from "@/lib/utils";
import { Activity, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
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
  // With no entries at all there is nothing to filter or summarise.
  const hasData = entries.length > 0;

  const [selectedMetric, setSelectedMetric] = useState<(typeof METRICS)[number]>(
    METRICS[0],
  );

  // ── Filter state ──────────────────────────────────────────────────────────
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());

  const handleFilterChange = useCallback((year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
  }, []);

  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const filterLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  const monthEntries = useMemo(
    () =>
      entries.filter((e) => {
        const d = new Date(e.createdAt);
        return d.getFullYear() === selectedYear && d.getMonth() === selectedMonth;
      }),
    [entries, selectedYear, selectedMonth],
  );

  const weeklyDataRaw = useMemo(() => buildWeeklyData(monthEntries), [monthEntries]);
  const weeklyData = useMemo(
    () =>
      weeklyDataRaw.length === 1
        ? [weeklyDataRaw[0], weeklyDataRaw[0]]
        : weeklyDataRaw,
    [weeklyDataRaw],
  );

  // Compare the second half of the week's values against the first half for
  // the currently selected metric, so the trend badge reflects real data
  // instead of a fixed claim.
  const trend = useMemo(() => {
    const values = weeklyData
      .map((d) => d[selectedMetric.key as keyof typeof d])
      .filter((v): v is number => typeof v === "number" && v > 0);
    if (values.length < 2) return "flat" as const;
    const mid = Math.ceil(values.length / 2);
    const firstHalfAvg =
      values.slice(0, mid).reduce((a, b) => a + b, 0) / mid;
    const secondHalfAvg =
      values.slice(mid).reduce((a, b) => a + b, 0) / (values.length - mid);
    const changeRatio = (secondHalfAvg - firstHalfAvg) / firstHalfAvg;
    if (changeRatio > 0.05) return "up" as const;
    if (changeRatio < -0.05) return "down" as const;
    return "flat" as const;
  }, [weeklyData, selectedMetric]);

  const latest = {
    sleep: getLatestByType(monthEntries, "sleep"),
    steps: getLatestByType(monthEntries, "steps"),
    calories: getLatestByType(monthEntries, "calories"),
    water: getLatestByType(monthEntries, "water"),
  };

  const isEmpty = monthEntries.length === 0;

  return (
    <div className="flex h-full flex-col">
      {/* Fixed header */}
      {hasData && (
      <div className="shrink-0 space-y-6">
        {/* Metrics strip */}
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="grid grid-cols-4">
              {getHealthOverviewMetrics(latest).map(
                ({ title, value, icon: Icon, color }, index) => (
                  <div
                    key={title}
                    className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center"
                  >
                    {index > 0 && (
                      <span
                        aria-hidden
                        className="absolute inset-y-[22%] left-0 w-px bg-border"
                      />
                    )}
                    <div className="flex items-baseline justify-center gap-1.5">
                      <Icon className={cn("size-3.5", color)} aria-hidden="true" />
                      <span className="text-lg font-semibold tracking-tight tabular-nums leading-none">
                        {value}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {title}
                    </p>
                  </div>
                ),
              )}
            </div>
          </CardContent>
        </Card>

        {/* Filters */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <DateFilter
            value={selectedMonthKey}
            onChange={(v) => {
              const [y, m] = v.split("-").map(Number);
              handleFilterChange(y, m - 1);
            }}
            variant="month"
            dataCy="health-overview-month-filter"
            fitContent
          />
        </div>
      </div>
      )}

      {/* Weekly Trends */}
      <div className={cn("flex-1 flex flex-col overflow-y-auto no-scrollbar pb-4", hasData && "mt-6")}>
        <Card
          className={cn(
            "flex flex-col",
            isEmpty && "flex-1 overflow-hidden",
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 shrink-0">
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">Weekly Trends</CardTitle>
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs",
                trend === "up" && "bg-success/12 text-success",
                trend === "down" && "bg-destructive/12 text-destructive",
                trend === "flat" && "bg-foreground/6 text-muted-foreground",
              )}
            >
              {trend === "up" && <TrendingUp className="size-3.5" aria-hidden="true" />}
              {trend === "down" && <TrendingDown className="size-3.5" aria-hidden="true" />}
              {trend === "flat" && <Minus className="size-3.5" aria-hidden="true" />}
              <span className="font-medium">
                {trend === "up"
                  ? `${selectedMetric.label} improving`
                  : trend === "down"
                    ? `${selectedMetric.label} declining`
                    : `${selectedMetric.label} steady`}
              </span>
            </div>
          </CardHeader>

          <CardContent className={cn(isEmpty && "flex-1 flex flex-col")}>
            {isEmpty ? (
              <EmptyState
                icon={Activity}
                centered
                bordered={false}
                title="No health data"
                description={`No health entries logged for ${filterLabel}. Log a vital or workout to see trends.`}
              />
            ) : (
              <>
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
                        tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                      />
                      <YAxis hide />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--popover)",
                          border: "1px solid var(--border)",
                          borderRadius: "12px",
                          boxShadow: "var(--elevation-float)",
                          color: "var(--popover-foreground)",
                          fontSize: "12px",
                        }}
                        labelStyle={{ color: "var(--popover-foreground)" }}
                        cursor={{ stroke: "var(--border)" }}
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
                          "pressable flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-ios",
                          active
                            ? "border-border bg-foreground/6 text-foreground"
                            : "border-transparent text-muted-foreground hover:bg-foreground/4",
                        )}
                      >
                        <div
                          className="size-2.5 rounded-full"
                          aria-hidden="true"
                          style={{ backgroundColor: metric.color }}
                        />
                        <span>{metric.label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
