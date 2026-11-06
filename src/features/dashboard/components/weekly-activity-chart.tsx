"use client";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useHealth } from "@/features/health/hooks/queries";
import { BarChart3, TrendingDown, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { WeeklyActivityChartProps } from "../types";
import { useMemo } from "react";

export function WeeklyActivityChart({
  currentEmail,
}: WeeklyActivityChartProps) {
  const { workouts } = useHealth({ userEmail: currentEmail });

  const { last7, prev7 } = useMemo(() => {
    const sorted = [...workouts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return {
      last7: sorted.slice(0, 7).reverse(),
      prev7: sorted.slice(7, 14),
    };
  }, [workouts]);

  const totalHours = useMemo(() => (last7.reduce((sum, w) => sum + w.duration, 0) / 60), [last7]);
  const prevHours = useMemo(() => (prev7.reduce((sum, w) => sum + w.duration, 0) / 60), [prev7]);

  const percentChange =
    prevHours > 0 ? ((totalHours - prevHours) / prevHours) * 100 : 0;
  const isPositive = percentChange >= 0;

  const data = useMemo(() =>
    last7.map((w) => ({
      name: new Date(w.createdAt).toLocaleDateString("en-US", {
        weekday: "short",
      }),
      caloriesBurned: w.caloriesBurned ?? 0,
      durationMin: w.duration ?? 0,
    })), [last7]);

  return (
    <Card data-cy="weekly-activity-chart" className="col-span-full lg:col-span-2">
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <div>
          <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">
            Weekly Activity
          </CardTitle>
          <CardDescription className="mt-1 flex items-center gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {totalHours.toFixed(1)}h
            </span>
            {prevHours > 0 && (
              <Badge
                variant="secondary"
                className={`gap-1 ${isPositive ? "bg-success/12 text-success" : "bg-destructive/12 text-destructive"}`}
              >
                {isPositive ? (
                  <TrendingUp className="size-3" aria-hidden="true" />
                ) : (
                  <TrendingDown className="size-3" aria-hidden="true" />
                )}
                {isPositive ? "+" : ""}
                {percentChange.toFixed(1)}%
              </Badge>
            )}
          </CardDescription>
        </div>
        <div className="icon-tile size-9 rounded-xl">
          <BarChart3 className="size-5 text-chart-1" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-50 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="colorCaloriesBurned"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0}
                  />
                </linearGradient>
                <linearGradient id="colorDuration" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--chart-2)"
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--chart-2)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                yAxisId="left"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  boxShadow: "var(--elevation-float)",
                  color: "var(--popover-foreground)",
                }}
                labelStyle={{ color: "var(--popover-foreground)" }}
              />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="caloriesBurned"
                stroke="var(--chart-1)"
                fillOpacity={1}
                fill="url(#colorCaloriesBurned)"
                strokeWidth={2}
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="durationMin"
                stroke="var(--chart-2)"
                fillOpacity={1}
                fill="url(#colorDuration)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 flex items-center justify-center gap-6 text-xs">
          <div className="flex items-center gap-2">
            <div className="size-3 rounded-full bg-chart-1" />
            <span className="text-muted-foreground">Calories Burned</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="size-3 rounded-full bg-chart-2" />
            <span className="text-muted-foreground">Workout Duration</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
