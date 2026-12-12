"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Heart, Zap, Target, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";

interface InsightsCardProps {
  module: "finance" | "health" | "habits" | "goals" | "performance";
  insights: string[];
  isLoading: boolean;
  /** AI-written summary from the on-device assistant. Absent until the assistant has written one today. */
  narrative?: string | null;
}

/** Starter question for the "Ask AI" link, for the modules the assistant covers. */
const ASK_AI: Partial<Record<InsightsCardProps["module"], { domain: "finance" | "health" | "performance"; question: string }>> = {
  finance: { domain: "finance", question: "What stands out in my finances this month?" },
  health: { domain: "health", question: "What stands out in my health logs?" },
  performance: { domain: "performance", question: "What stands out in my performance?" },
};

const MODULE_CONFIG = {
  finance: {
    label: "Finance",
    icon: Wallet,
    color: "text-chart-2",
  },
  health: {
    label: "Health",
    icon: Heart,
    color: "text-chart-5",
  },
  habits: {
    label: "Habits",
    icon: Activity,
    color: "text-chart-3",
  },
  goals: {
    label: "Goals",
    icon: Target,
    color: "text-info",
  },
  performance: {
    label: "Performance",
    icon: Zap,
    color: "text-chart-1",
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

export function InsightsCard({ module, insights, isLoading, narrative }: InsightsCardProps) {
  const config = MODULE_CONFIG[module];
  const Icon = config.icon;
  const ask = ASK_AI[module];

  if (isLoading) {
    return (
      <Card data-cy={`insights-card-${module}`} data-cy-state="loading" className="relative overflow-hidden">
        <div className="p-6 space-y-3">
          <div className="h-4 w-24 bg-foreground/6 animate-shimmer rounded-full" />
          <div className="space-y-2">
            <div className="h-3 w-full bg-foreground/6 animate-shimmer rounded-full" />
            <div className="h-3 w-full bg-foreground/6 animate-shimmer rounded-full" />
            <div className="h-3 w-full bg-foreground/6 animate-shimmer rounded-full" />
          </div>
        </div>
      </Card>
    );
  }

  if ((!insights || insights.length === 0) && !narrative) {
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
      <CardHeader className="relative flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">
          {config.label} Insights
        </CardTitle>
        <div className="icon-tile size-9 rounded-xl">
          <Icon className={cn("size-5", config.color)} aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent className="relative space-y-3">
        {narrative && (
          <div className="space-y-1" data-cy="insight-narrative">
            <p className="text-sm leading-snug">{narrative}</p>
            <p className="text-xs text-muted-foreground">Written by the on-device assistant.</p>
          </div>
        )}
        <div className="flex flex-col gap-3">
          {(insights ?? []).slice(0, narrative ? 2 : 3).map((insight, idx) => {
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
                    "mt-1.5 size-1.5 shrink-0 rounded-full",
                    isWarning ? "bg-warning" : "bg-success"
                  )}
                />
                <p className="text-muted-foreground leading-snug">{text}</p>
              </div>
            );
          })}
        </div>
        {ask && <AskAiLink domain={ask.domain} question={ask.question} />}
      </CardContent>
    </Card>
  );
}
