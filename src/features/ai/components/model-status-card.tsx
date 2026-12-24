"use client";

import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

import type { LLMLoadProgress } from "../types";

const SETTINGS_HREF = "/settings/assistant?tab=model";

type ModelStatusCardProps =
  | { kind: "loading"; modelLabel: string; progress: LLMLoadProgress | null }
  | { kind: "error"; message: string; onRetry?: () => void; waitingQuestion?: string; onCancelWaiting?: () => void }
  | { kind: "unsupported"; reason: string };

/** Presentational: what the assistant page shows while its chosen model loads, fails or cannot run. */
export function ModelStatusCard(props: ModelStatusCardProps) {
  if (props.kind === "unsupported") {
    return (
      <Card data-cy="assistant-unsupported">
        <CardContent className="space-y-1 p-4 text-sm">
          <p>{props.reason}</p>
          <p className="text-muted-foreground">
            Simple questions about your data, like &ldquo;How much did I spend this month?&rdquo;, still work.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (props.kind === "loading") {
    return (
      <Card data-cy="assistant-loading-card">
        <CardContent className="space-y-2 p-4" data-cy="assistant-progress">
          <p className="text-sm font-medium">Loading {props.modelLabel}…</p>
          <Progress value={Math.round((props.progress?.progress ?? 0) * 100)} />
          <p className="text-xs text-muted-foreground">
            {props.progress?.text ?? "Starting"}. A model you already downloaded in Settings loads from this device;
            it is only fetched again if it is missing.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-cy="assistant-load-error">
      <CardContent className="space-y-2 p-4 text-sm">
        <p className="text-destructive" data-cy="assistant-error">
          {props.message}
        </p>
        <div className="flex flex-wrap gap-2">
          {props.onRetry && (
            <Button size="sm" data-cy="assistant-retry" onClick={props.onRetry}>
              Try again
            </Button>
          )}
          <Link
            href={SETTINGS_HREF}
            className={buttonVariants({ size: "sm", variant: "outline" })}
            data-cy="open-model-settings"
          >
            Open assistant model settings
          </Link>
          {props.waitingQuestion && props.onCancelWaiting && (
            <Button size="sm" variant="ghost" data-cy="assistant-cancel-waiting" onClick={props.onCancelWaiting}>
              Not now
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
