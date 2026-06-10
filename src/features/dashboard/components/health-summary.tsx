"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useHealthStats } from "@/features/health/hooks/useHealthStats";
import { Droplets, Flame, Footprints, Heart, Moon } from "lucide-react";
import { useMemo } from "react";
import { HealthSummaryProps } from "../types";

export function HealthSummary({ currentEmail }: HealthSummaryProps) {
  const { stats, isLoading } = useHealthStats(currentEmail);

  if (isLoading) return <Card className="relative overflow-hidden"><div className="p-6 text-sm text-muted-foreground">Loading...</div></Card>;
  if (!stats) return <Card className="relative overflow-hidden"><div className="p-6 text-sm text-muted-foreground">No data available.</div></Card>;

  const { averages } = stats;

  const healthMetrics = [
    {
      id: 1,
      title: "Sleep",
      value: averages.sleep ? `${averages.sleep.toFixed(1)}h` : "—",
      target: "8h goal",
      progress: averages.sleep ? Math.min(100, (averages.sleep / 8) * 100) : 0,
      icon: Moon,
      color: "text-indigo-500",
      bgColor: "bg-indigo-500/10",
    },
    {
      id: 2,
      title: "Steps",
      value: averages.steps ? Math.round(averages.steps).toLocaleString() : "—",
      target: "10k goal",
      progress: averages.steps ? Math.min(100, (averages.steps / 10000) * 100) : 0,
      icon: Footprints,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
    },
    {
      id: 3,
      title: "Calories",
      value: averages.calories ? Math.round(averages.calories).toLocaleString() : "—",
      target: "2,200 goal",
      progress: averages.calories ? Math.min(100, (averages.calories / 2200) * 100) : 0,
      icon: Flame,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
    {
      id: 4,
      title: "Water",
      value: averages.water ? `${averages.water.toFixed(1)}L` : "—",
      target: "3L goal",
      progress: averages.water ? Math.min(100, (averages.water / 3) * 100) : 0,
      icon: Droplets,
      color: "text-sky-500",
      bgColor: "bg-sky-500/10",
    },
  ];

  return (
    <Card className="relative overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-br from-destructive/10 via-transparent to-transparent" />
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Health Summary
        </CardTitle>
        <div className="flex size-9 items-center justify-center rounded-lg bg-destructive/10">
          <Heart className="size-5 text-destructive" />
        </div>
      </CardHeader>
      <CardContent className="relative space-y-6">
        {healthMetrics.map((metric) => (
          <div key={metric.id} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`flex size-8 items-center justify-center rounded-lg ${metric.bgColor}`}
                >
                  <metric.icon className={`size-4 ${metric.color}`} />
                </div>
                <div>
                  <p className="text-sm font-medium">{metric.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {metric.target}
                  </p>
                </div>
              </div>
              <span className="text-lg font-semibold">{metric.value}</span>
            </div>
            <Progress value={metric.progress} className="h-1.5" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
