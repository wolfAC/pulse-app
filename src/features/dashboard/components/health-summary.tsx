"use client";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useHealthStats } from "@/features/health/hooks/useHealthStats";
import { Droplets, Flame, Footprints, Heart, Moon } from "lucide-react";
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
      color: "text-chart-1",
    },
    {
      id: 2,
      title: "Steps",
      value: averages.steps ? Math.round(averages.steps).toLocaleString() : "—",
      target: "10k goal",
      progress: averages.steps ? Math.min(100, (averages.steps / 10000) * 100) : 0,
      icon: Footprints,
      color: "text-chart-2",
    },
    {
      id: 3,
      title: "Calories",
      value: averages.calories ? Math.round(averages.calories).toLocaleString() : "—",
      target: "2,200 goal",
      progress: averages.calories ? Math.min(100, (averages.calories / 2200) * 100) : 0,
      icon: Flame,
      color: "text-chart-3",
    },
    {
      id: 4,
      title: "Water",
      value: averages.water ? `${averages.water.toFixed(1)}L` : "—",
      target: "3L goal",
      progress: averages.water ? Math.min(100, (averages.water / 3) * 100) : 0,
      icon: Droplets,
      color: "text-info",
    },
  ];

  return (
    <Card data-cy="health-summary-card" className="relative overflow-hidden">
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">
          Health Summary
        </CardTitle>
        <div className="icon-tile size-9 rounded-xl">
          <Heart className="size-5 text-chart-5" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent className="relative space-y-6">
        {healthMetrics.map((metric) => (
          <div key={metric.id} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="icon-tile size-8 rounded-xl"
                >
                  <metric.icon className={`size-4 ${metric.color}`} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium">{metric.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {metric.target}
                  </p>
                </div>
              </div>
              <span className="text-lg font-semibold tracking-tight tabular-nums">{metric.value}</span>
            </div>
            <Progress value={metric.progress} className="h-1.5" />
          </div>
        ))}
        <div className="mt-3">
          <AskAiLink domain="health" question="How is my sleep trending?" />
        </div>
      </CardContent>
    </Card>
  );
}
