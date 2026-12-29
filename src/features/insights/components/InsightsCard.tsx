"use client";

import React from "react";
import Link from "next/link";
import { Block } from "@/components/ui/plate-parts";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { isWarning } from "../utils/focus";
import { insightAction } from "../utils/insight-actions";

interface InsightsCardProps {
  module: "finance" | "health" | "habits" | "goals" | "performance";
  insights: string[];
  isLoading: boolean;
  /** AI-written summary from the on-device assistant. Absent until the assistant has written one today. */
  narrative?: string | null;
  /** When the summary was written (epoch ms), shown next to it. */
  narrativeAt?: number;
}

/** "9:12 pm" for today, otherwise the date. */
function writtenAt(at: number | undefined): string {
  if (!at) return "";
  const d = new Date(at);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

/** Starter question for the "Ask AI" link, for the modules the assistant covers. */
const ASK_AI: Partial<Record<InsightsCardProps["module"], { domain: "finance" | "health" | "performance"; question: string }>> = {
  finance: { domain: "finance", question: "What stands out in my finances this month?" },
  health: { domain: "health", question: "What stands out in my health logs?" },
  performance: { domain: "performance", question: "What stands out in my performance?" },
};

const LABELS = { finance: "Finance", health: "Health", habits: "Habits", goals: "Goals", performance: "Work" };

export function InsightsCard({ module, insights, isLoading, narrative, narrativeAt }: InsightsCardProps) {
  const label = LABELS[module];
  const ask = ASK_AI[module];

  if (isLoading) {
    return (
      <Block title={label} data-cy={`insights-card-${module}`} data-cy-state="loading">
        <Skeleton className="h-12 w-full" />
      </Block>
    );
  }

  if ((!insights || insights.length === 0) && !narrative) {
    return (
      <Block title={label} data-cy={`insights-card-${module}`} data-cy-state="empty">
        <p className="py-2 text-muted-foreground">Not enough data yet</p>
      </Block>
    );
  }

  return (
    <Block title={label} action={ask && <AskAiLink domain={ask.domain} question={ask.question} />} data-cy={`insights-card-${module}`} data-cy-state="loaded">
      {narrative && (
        <div className="border-b border-border py-3" data-cy="insight-narrative">
          <p className="text-[1.0625rem] leading-snug">{narrative}</p>
          <p className="text-[0.9375rem] text-muted-foreground" data-cy="insight-narrative-source">
            Written on this device{narrativeAt ? `, ${writtenAt(narrativeAt)}` : ""}.
          </p>
        </div>
      )}
      {(insights ?? []).slice(0, narrative ? 2 : 3).map((insight, idx) => {
        // Defensive: tolerate a stale/malformed cache entry that isn't a
        // plain string so one bad insight can't crash the dashboard.
        const text = String(insight ?? "");
        const warning = isWarning(text);
        const action = insightAction(module, text);
        return (
          <div key={idx} data-cy="insight-item" className="border-b border-border py-3">
            <p data-cy="insight-dot" data-cy-warning={`${warning}`} className={cn("text-[1.0625rem] leading-snug", warning && "text-destructive")}>
              {text}
            </p>
            {action && (
              <Link href={action.href} data-cy="insight-action" className="inline-flex min-h-8 items-center text-[0.9375rem] font-medium text-primary underline underline-offset-4">
                {action.label}
              </Link>
            )}
          </div>
        );
      })}
    </Block>
  );
}
