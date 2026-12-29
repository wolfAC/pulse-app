"use client";

import { useEffect, useState } from "react";

import { } from "lucide-react";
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
  /** The first month there is data for, "YYYY-MM". */
  dataSince?: string;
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

function sourceLine(source: AnswerSource | undefined, domainLabel: string, since?: string, fromData = false): string | null {
  const data = since
    ? `your data, ${new Date(`${since}-01T00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" })} till now`
    : `your ${domainLabel.toLowerCase()} data`;
  switch (source) {
    case "scan":
      return "Read on this device. Nothing is saved until you confirm, and the photo never is.";
    case "calc":
      return fromData ? `Calculated from ${data}` : "Calculated, no AI used";
    case "model":
      return `On-device AI, ${data}`;
    case "shortcut":
      return `From ${data}`;
    case "fallback":
      return "The AI's answer couldn't be checked, so these are your own figures";
    case "guardrail":
    case "help":
      return "No AI used";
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
/** "29 Dec, 9:17 pm" */
const formatWhen = (at: number) =>
  `${new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })}`;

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
export function ChatThread({ messages, domainLabel, dataSince, domain, describeDraft, onDraftChange, onDraftConfirm, onDraftCancel, onStopScan, describeRule, existingRule, onRuleChange, onRuleSave, onRuleDismiss, describePlan, onPlanChange, onPlanConfirm, onPlanCancel }: ChatThreadProps) {
  return (
    <ol className="space-y-5" data-cy="chat-thread" data-cy-domain={domain} aria-live="polite">
      {messages.map((message) => {
        const isUser = message.role === "user";
        const source = isUser ? null : sourceLine(message.source, domainLabel, dataSince, message.calc?.modelUsed || message.calc?.fromData);
        const hasCard = !!(message.draft || message.rule || message.plan);
        const showBubble = isUser || !!message.content || message.streaming || !hasCard;
        return (
          <li
            key={message.id}
            data-cy="chat-message"
            data-cy-role={message.role}
            data-cy-source={message.source}
            className={cn("flex gap-2.5 animate-in fade-in-0 slide-in-from-bottom-1 duration-200", isUser ? "justify-end" : "justify-start")}
          >
            <div className={cn("min-w-0 space-y-2", isUser ? "max-w-[85%]" : hasCard ? "w-full max-w-[min(100%,36rem)]" : "max-w-[85%]")}>
              {showBubble && (
                <div
                  className={cn(
                    "space-y-1.5 px-4 py-2.5 text-[0.9375rem] leading-relaxed",
                    isUser ? "bg-primary text-primary-foreground" : "bg-tint",
                  )}
                >
                  <p className="whitespace-pre-wrap wrap-break-word" data-cy="chat-message-text">
                    {message.content || (message.streaming ? "…" : "")}
                  </p>
                  {message.stopped && <p className="text-xs opacity-70">Stopped.</p>}
                  {message.calc && !message.streaming && (
                    <div className="space-y-1 text-xs text-muted-foreground" data-cy="calc-detail">
                      {(message.calc.modelUsed || message.calc.fromData) && <p data-cy="calc-caption">Understood as: {message.calc.caption}</p>}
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
                  {!!message.found?.length && !message.streaming && (
                    <details className="text-xs text-muted-foreground" data-cy="chat-found">
                      <summary className="cursor-pointer py-1 select-none">Show figures</summary>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {message.found.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    </details>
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
              {!message.streaming && message.role === "assistant" && (message.elapsedMs !== undefined || source || (message.at && message.content)) ? (
                <div className="flex items-baseline justify-between gap-4 px-1">
                <div className="min-w-0 space-y-0.5">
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
                {message.at !== undefined && (
                  <time className="shrink-0 text-xs text-muted-foreground tabular-nums" dateTime={new Date(message.at).toISOString()} data-cy="chat-time">
                    {formatWhen(message.at)}
                  </time>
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
