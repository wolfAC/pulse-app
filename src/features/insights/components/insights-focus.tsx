"use client";

import { Activity, Heart, Sparkles, Target, Wallet, Zap } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

import { type FocusResult, type InsightModule, isWarning } from "../utils/focus";
import { insightAction } from "../utils/insight-actions";

const ICONS: Record<InsightModule, typeof Wallet> = {
  finance: Wallet,
  health: Heart,
  habits: Activity,
  goals: Target,
  performance: Zap,
};

interface InsightsFocusProps {
  focus: FocusResult;
}

/**
 * The few insights to look at first. Which ones, and in what order, is chosen by the on-device model
 * when it has done so today, otherwise by code from how urgent each reads. The text is always the
 * insight as the analytics wrote it; the model never writes it.
 */
export function InsightsFocus({ focus }: InsightsFocusProps) {
  if (focus.items.length === 0) return null;
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm" data-cy="insights-focus" data-cy-source={focus.source}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-tight">Focus today</h3>
        <span className="flex items-center gap-1 text-xs text-muted-foreground" data-cy="focus-source">
          {focus.source === "model" && <Sparkles className="size-3.5" aria-hidden="true" />}
          {focus.source === "model" ? "Picked on this device" : "Most urgent first"}
        </span>
      </div>
      <ol className="space-y-3">
        {focus.items.map((item, i) => {
          const Icon = ICONS[item.module];
          const action = insightAction(item.module, item.text);
          return (
            <li key={item.text} className="flex items-start gap-3" data-cy="focus-item" data-cy-module={item.module}>
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full",
                  isWarning(item.text) ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary",
                )}
                aria-hidden="true"
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm leading-snug">
                  <span className="sr-only">{i + 1}. </span>
                  {item.text}
                </p>
                {action && (
                  <Link href={action.href} data-cy="focus-action" className="inline-flex min-h-8 items-center text-xs font-medium text-primary underline-offset-2 hover:underline">
                    {action.label}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
