"use client";

import { useEffect, useState } from "react";

import { Sparkles } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { AIDomain } from "../types";
import { actionByName } from "../creation/registry";
import type { Args } from "../creation/types";
import type { AnswerSource, ChatMessage, PlanDraft } from "../hooks/use-assistant-chat";
import type { RuleProposal } from "../utils/rule-learning";
import type { TransactionDraft } from "../utils/transaction-draft";
import { RuleCard } from "./rule-card";
import { PlanCard } from "./plan-card";
import { TransactionDraftCard } from "./transaction-draft-card";

interface ChatThreadProps {
  messages: ChatMessage[];
  domainLabel: string;
  /** Epoch ms of the analytics the answers are based on. */
  dataUpdatedAt?: number;
  domain: AIDomain;
  describeDraft?: (draft: TransactionDraft) => string;
  onDraftChange?: (messageId: string, draft: TransactionDraft) => void;
  onDraftConfirm?: (messageId: string) => void;
  onDraftCancel?: (messageId: string) => void;
  /** Stops reading a bill photo that is in progress. */
  onStopScan?: () => void;
  describeRule?: (rule: RuleProposal) => string;
  existingRule?: (rule: RuleProposal) => string | undefined;
  onRuleChange?: (messageId: string, rule: RuleProposal) => void;
  onRuleSave?: (messageId: string) => void;
  onRuleDismiss?: (messageId: string) => void;
  describePlan?: (plan: PlanDraft) => string;
  onPlanChange?: (messageId: string, change: { args?: Args; items?: string[] }) => void;
  onPlanConfirm?: (messageId: string) => void;
  onPlanCancel?: (messageId: string) => void;
}

function sourceLine(source: AnswerSource | undefined, domainLabel: string, updatedAt?: number, modelUsed = false): string | null {
  switch (source) {
    case "scan":
      return "Read on this device. The photo isn't saved, and nothing is saved until you confirm.";
    case "calc":
      return modelUsed
        ? "Calculated by code from your transactions. The on-device model only chose what to calculate."
        : "Calculated directly. No AI model was used.";
    case "model": {
      const when = updatedAt ? `, updated ${new Date(updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "";
      return `Written by the on-device model from your ${domainLabel.toLowerCase()} summary${when}.`;
    }
    case "shortcut":
      return "Answered directly from your data. No AI model was used.";
    case "fallback":
      return "The model's answer couldn't be checked against your data, so these are your figures instead.";
    case "guardrail":
    case "help":
      return "Not answered by the AI model.";
    case "no_model":
      return null;
    case "draft":
    case "rule":
      return "Nothing is saved until you confirm.";
    case "create":
      return null;
    default:
      return null;
  }
}

/** Counts up while the model is working, so a slow answer does not look frozen. */
function LiveTimer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, []);
  return (
    <p className="text-xs text-muted-foreground" data-cy="chat-running" role="timer" aria-label="Time running">
      Running for {formatElapsed(Math.max(0, now - startedAt))}
    </p>
  );
}

/** "4.2 s" under a minute, "1 min 5 s" above. */
function formatElapsed(ms: number): string {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  return `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
}

/** Presentational list of messages with a source line under each assistant reply. */
export function ChatThread({ messages, domainLabel, dataUpdatedAt, domain, describeDraft, onDraftChange, onDraftConfirm, onDraftCancel, onStopScan, describeRule, existingRule, onRuleChange, onRuleSave, onRuleDismiss, describePlan, onPlanChange, onPlanConfirm, onPlanCancel }: ChatThreadProps) {
  return (
    <ol className="space-y-5" data-cy="chat-thread" data-cy-domain={domain} aria-live="polite">
      {messages.map((message) => {
        const isUser = message.role === "user";
        const source = isUser ? null : sourceLine(message.source, domainLabel, dataUpdatedAt, message.calc?.modelUsed);
        const hasCard = !!(message.draft || message.rule || message.plan);
        const showBubble = isUser || !!message.content || message.streaming || !hasCard;
        return (
          <li
            key={message.id}
            data-cy="chat-message"
            data-cy-role={message.role}
            data-cy-source={message.source}
            className={cn("flex gap-2.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200", isUser ? "justify-end" : "justify-start")}
          >
            {!isUser && (
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
                <Sparkles className="size-4" />
              </span>
            )}
            <div className={cn("min-w-0 space-y-2", isUser ? "max-w-[85%]" : hasCard ? "w-full max-w-[min(100%,36rem)]" : "max-w-[85%]")}>
              {showBubble && (
                <div
                  className={cn(
                    "space-y-1.5 px-4 py-2.5 text-[0.9375rem] leading-relaxed",
                    isUser ? "rounded-2xl rounded-br-md bg-primary text-primary-foreground" : "rounded-2xl rounded-tl-md border bg-muted/60",
                  )}
                >
                  <p className="whitespace-pre-wrap wrap-break-word" data-cy="chat-message-text">
                    {message.content || (message.streaming ? "…" : "")}
                  </p>
                  {message.stopped && <p className="text-xs opacity-70">Stopped.</p>}
                  {message.calc && !message.streaming && (
                    <div className="space-y-1 text-xs text-muted-foreground" data-cy="calc-detail">
                      {message.calc.modelUsed && <p data-cy="calc-caption">Understood as: {message.calc.caption}</p>}
                      {message.calc.steps.length > 0 && (
                        <details data-cy="calc-steps">
                          <summary className="cursor-pointer select-none py-1">Show calculation</summary>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {message.calc.steps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  )}
                  {message.source === "no_model" && (
                    <Link
                      href="/settings/assistant?tab=model"
                      className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-2"
                      data-cy="open-model-settings"
                    >
                      Open assistant model settings
                    </Link>
                  )}
                </div>
              )}
              {message.draft && (
                <TransactionDraftCard
                  id={message.id}
                  draft={message.draft.value}
                  status={message.draft.status}
                  error={message.draft.error}
                  scan={message.draft.scan}
                  summary={describeDraft ? describeDraft(message.draft.value) : ""}
                  onChange={(d) => onDraftChange?.(message.id, d)}
                  onConfirm={() => onDraftConfirm?.(message.id)}
                  onCancel={() => onDraftCancel?.(message.id)}
                />
              )}
              {message.rule && (
                <RuleCard
                  id={message.id}
                  rule={message.rule.value}
                  status={message.rule.status}
                  error={message.rule.error}
                  summary={describeRule ? describeRule(message.rule.value) : ""}
                  existing={existingRule?.(message.rule.value)}
                  onChange={(r) => onRuleChange?.(message.id, r)}
                  onSave={() => onRuleSave?.(message.id)}
                  onDismiss={() => onRuleDismiss?.(message.id)}
                />
              )}
              {message.plan && <PlanMessage message={message} describePlan={describePlan} onPlanChange={onPlanChange} onPlanConfirm={onPlanConfirm} onPlanCancel={onPlanCancel} />}
              {message.scanning && onStopScan && (
                <Button size="sm" variant="outline" className="h-11" data-cy="scan-stop" onClick={onStopScan}>
                  Stop
                </Button>
              )}
              {message.streaming && message.startedAt !== undefined && <LiveTimer startedAt={message.startedAt} />}
              {(message.elapsedMs !== undefined && !message.streaming) || (source && !message.streaming) ? (
                <div className="space-y-0.5 px-1">
                  {message.elapsedMs !== undefined && !message.streaming && (
                    <p className="text-xs text-muted-foreground" data-cy="chat-elapsed">
                      Answered in {formatElapsed(message.elapsedMs)}
                    </p>
                  )}
                  {source && !message.streaming && (
                    <p className="text-xs text-muted-foreground" data-cy="chat-source">
                      {source}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function PlanMessage({
  message,
  describePlan,
  onPlanChange,
  onPlanConfirm,
  onPlanCancel,
}: {
  message: ChatMessage;
  describePlan?: (plan: PlanDraft) => string;
  onPlanChange?: (messageId: string, change: { args?: Args; items?: string[] }) => void;
  onPlanConfirm?: (messageId: string) => void;
  onPlanCancel?: (messageId: string) => void;
}) {
  const plan = message.plan;
  const spec = plan ? actionByName(plan.action) : undefined;
  if (!plan || !spec) return null;
  const check = spec.validate(plan.args, plan.items);
  return (
    <PlanCard
      id={message.id}
      noun={spec.noun}
      fields={spec.fields}
      planned={spec.planned}
      problem={check.ok ? undefined : check.error}
      args={plan.args}
      items={plan.items}
      status={plan.status}
      error={plan.error}
      modelUsed={plan.modelUsed}
      summary={describePlan ? describePlan(plan) : ""}
      onChange={(change) => onPlanChange?.(message.id, change)}
      onConfirm={() => onPlanConfirm?.(message.id)}
      onCancel={() => onPlanCancel?.(message.id)}
    />
  );
}
