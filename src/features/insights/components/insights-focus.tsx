"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";

import { Note } from "@/components/ui/plate-parts";
import { cn } from "@/lib/utils";

import { type FocusResult, isWarning } from "../utils/focus";
import { insightAction } from "../utils/insight-actions";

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
    <Note title={<span className="flex items-center gap-2"><Sparkles className="size-5 shrink-0" aria-hidden="true" />Focus today</span>} data-cy="insights-focus" data-cy-source={focus.source}>
      <ol className="space-y-2 pt-1 text-foreground">
        {focus.items.map((item) => {
          const action = insightAction(item.module, item.text);
          return (
            <li key={item.text} data-cy="focus-item" data-cy-module={item.module}>
              <p className={cn("text-[1.0625rem] leading-snug font-semibold", isWarning(item.text) && "text-destructive")}>{item.text}</p>
              {action && (
                <Link href={action.href} data-cy="focus-action" className="inline-flex min-h-8 items-center text-[0.9375rem] underline underline-offset-4">
                  {action.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-sm" data-cy="focus-source">
        {focus.source === "model" ? "Picked on this device" : "Most urgent first"}
      </p>
    </Note>
  );
}
