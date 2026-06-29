"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Heart, Zap, Target, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

interface InsightsCardProps {
  module: "finance" | "health" | "habits" | "goals" | "performance";
  insights: string[];
  isLoading: boolean;
}

const MODULE_CONFIG = {
  finance: {
    label: "Finance",
    icon: Wallet,
    color: "text-green-600",
    bgColor: "bg-green-500/10",
    bgGradient: "from-green-500/10",
  },
  health: {
    label: "Health",
    icon: Heart,
    color: "text-destructive",
    bgColor: "bg-destructive/10",
    bgGradient: "from-destructive/10",
  },
  habits: {
    label: "Habits",
    icon: Activity,
    color: "text-indigo-500",
    bgColor: "bg-indigo-500/10",
    bgGradient: "from-indigo-500/10",
  },
  goals: {
    label: "Goals",
    icon: Target,
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    bgGradient: "from-orange-500/10",
  },
  performance: {
    label: "Performance",
    icon: Zap,
    color: "text-primary",
    bgColor: "bg-primary/10",
    bgGradient: "from-primary/10",
  },
};

const WARNING_KEYWORDS = [
  "over budget",
  "negative",
  "at risk",
  "overdue",
  "below",
  "missed",
  "no workouts",
  "down",
];

export function InsightsCard({ module, insights, isLoading }: InsightsCardProps) {
  const config = MODULE_CONFIG[module];
  const Icon = config.icon;

  if (isLoading) {
    return (
      <Card data-cy={`insights-card-${module}`} data-cy-state="loading" className="relative overflow-hidden">
        <div className="p-6 space-y-3">
          <div className="h-4 w-24 bg-muted animate-pulse rounded" />
          <div className="space-y-2">
            <div className="h-3 w-full bg-muted animate-pulse rounded" />
            <div className="h-3 w-full bg-muted animate-pulse rounded" />
            <div className="h-3 w-full bg-muted animate-pulse rounded" />
          </div>
        </div>
      </Card>
    );
  }

  if (!insights || insights.length === 0) {
    return (
      <Card data-cy={`insights-card-${module}`} data-cy-state="empty" className="relative overflow-hidden">
        <div className="flex h-full items-center justify-center p-6 text-center">
          <p className="text-sm text-muted-foreground">Not enough data yet</p>
        </div>
      </Card>
    );
  }

  return (
    <Card data-cy={`insights-card-${module}`} data-cy-state="loaded" className="relative overflow-hidden">
      <div className={cn("absolute inset-0 bg-linear-to-br via-transparent to-transparent", config.bgGradient)} />
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {config.label} Insights
        </CardTitle>
        <div className={cn("flex size-9 items-center justify-center rounded-lg", config.bgColor)}>
          <Icon className={cn("size-5", config.color)} />
        </div>
      </CardHeader>
      <CardContent className="relative space-y-3">
        <div className="flex flex-col gap-3">
          {insights.slice(0, 3).map((insight, idx) => {
            // Defensive: tolerate a stale/malformed cache entry that isn't a
            // plain string so one bad insight can't crash the dashboard.
            const text = String(insight ?? "");
            const isWarning = WARNING_KEYWORDS.some((kw) =>
              text.toLowerCase().includes(kw)
            );
            return (
              <div key={idx} data-cy="insight-item" className="flex items-start gap-2 text-sm">
                <div
                  data-cy="insight-dot"
                  data-cy-warning={`${isWarning}`}
                  className={cn(
                    "mt-1 size-1.5 shrink-0 rounded-full",
                    isWarning ? "bg-amber-500" : "bg-green-500"
                  )}
                />
                <p className="text-muted-foreground leading-tight">{text}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
