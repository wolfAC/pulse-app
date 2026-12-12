"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { generateId } from "@/lib/utils";

import { DOMAIN_CONFIG } from "../constants";
import type { AIDomain, LLMMessage } from "../types";
import type { AnalyticsInput, DomainContext } from "../utils/ai-context";
import { buildFactsFallback, buildRetryNote, planAnswer } from "../utils/answer-planner";
import { verifyNumbers } from "../utils/number-verifier";
import { buildMessages } from "../utils/prompts";
import type { UseLLMResult } from "./use-llm";

/** Where an answer came from; the UI shows this under each reply. */
export type AnswerSource = "model" | "shortcut" | "guardrail" | "no_data" | "fallback" | "unavailable";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: AnswerSource;
  /** True while the model is still writing this reply. */
  streaming?: boolean;
  stopped?: boolean;
}

interface Pending {
  domain: AIDomain;
  question: string;
  facts: DomainContext;
  /** Earlier turns, captured before the question was added to the thread. */
  history: LLMMessage[];
}

interface Options {
  llm: UseLLMResult;
  analytics: AnalyticsInput | null | undefined;
  currency?: string;
}

const emptyThreads = (): Record<AIDomain, ChatMessage[]> => ({ finance: [], health: [], performance: [] });

/**
 * Chat orchestration. Each question is planned first (refuse, answer from data, or use the
 * model). Model answers stream, are checked against the data, retried once if a number cannot
 * be verified, and replaced by the plain figures if the retry fails too.
 * Threads are transient UI state, one per domain.
 */
export function useAssistantChat({ llm, analytics, currency }: Options) {
  const [threads, setThreads] = useState<Record<AIDomain, ChatMessage[]>>(emptyThreads);
  const [pending, setPending] = useState<Pending | null>(null);
  const busyRef = useRef(false);
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  const llmRef = useRef(llm);
  llmRef.current = llm;

  const append = useCallback((domain: AIDomain, message: ChatMessage) => {
    setThreads((prev) => ({ ...prev, [domain]: [...prev[domain], message] }));
  }, []);

  const patch = useCallback((domain: AIDomain, id: string, change: Partial<ChatMessage>) => {
    setThreads((prev) => ({
      ...prev,
      [domain]: prev[domain].map((m) => (m.id === id ? { ...m, ...change } : m)),
    }));
  }, []);

  const runModel = useCallback(
    async (domain: AIDomain, question: string, facts: DomainContext, history: LLMMessage[]) => {
      busyRef.current = true;
      const replyId = generateId();
      append(domain, { id: replyId, role: "assistant", content: "", source: "model", streaming: true });

      try {
        const generate = async (extraNote?: string) => {
          const messages = buildMessages(domain, question, facts.text, history, undefined, facts.crossDomain);
          if (extraNote) messages.splice(messages.length - 1, 0, { role: "system", content: extraNote });
          let text = "";
          patch(domain, replyId, { content: "" });
          await llmRef.current.chat(messages, (delta) => {
            text += delta;
            patch(domain, replyId, { content: text });
          });
          return text;
        };

        let text = await generate();
        if (llmRef.current.wasAborted()) {
          patch(domain, replyId, { streaming: false, stopped: true });
          return;
        }
        if (!text.trim()) {
          patch(domain, replyId, { content: "Sorry, I couldn't come up with an answer.", source: "fallback", streaming: false });
          return;
        }

        let check = verifyNumbers(text, facts.text, question);
        if (!check.ok) {
          text = await generate(buildRetryNote(check.unsupported));
          if (llmRef.current.wasAborted()) {
            patch(domain, replyId, { streaming: false, stopped: true });
            return;
          }
          check = verifyNumbers(text, facts.text, question);
          if (!check.ok || !text.trim()) {
            patch(domain, replyId, { content: buildFactsFallback(domain, facts), source: "fallback", streaming: false });
            return;
          }
        }
        patch(domain, replyId, { streaming: false });
      } finally {
        busyRef.current = false;
      }
    },
    [append, patch],
  );

  const historyFor = (domain: AIDomain): LLMMessage[] =>
    threadsRef.current[domain]
      .filter((m) => !m.streaming && m.content.trim().length > 0)
      .map((m): LLMMessage => ({ role: m.role, content: m.content }));

  const ask = useCallback(
    async (domain: AIDomain, rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || busyRef.current || !DOMAIN_CONFIG[domain].enabled) return;

      const history = historyFor(domain);
      append(domain, { id: generateId(), role: "user", content: question });
      const plan = planAnswer({ domain, question, analytics, currency });

      if (plan.kind !== "model") {
        append(domain, { id: generateId(), role: "assistant", content: plan.text, source: plan.kind });
        return;
      }

      const status = llmRef.current.status;
      if (status === "unsupported") {
        append(domain, {
          id: generateId(),
          role: "assistant",
          content: `The on-device model isn't available here (${llmRef.current.unsupportedReason ?? "unsupported device"}). I can still answer simple questions about your data, like "How much did I spend this month?".`,
          source: "unavailable",
        });
        return;
      }
      if (status !== "ready") {
        // The question waits until the user has set up the model; see resumePending.
        setPending({ domain, question, facts: plan.facts, history });
        return;
      }
      await runModel(domain, question, plan.facts, history);
    },
    [analytics, append, currency, runModel],
  );

  /** Call when the model has just become ready: answers the question that was waiting. */
  const resumePending = useCallback(async () => {
    if (!pending || busyRef.current) return;
    const { domain, question, facts, history } = pending;
    setPending(null);
    await runModel(domain, question, facts, history);
  }, [pending, runModel]);

  useEffect(() => {
    if (pending && llm.status === "ready") void resumePending();
  }, [pending, llm.status, resumePending]);

  const cancelPending = useCallback(() => setPending(null), []);

  return {
    messages: (domain: AIDomain) => threads[domain],
    ask,
    pending,
    cancelPending,
    isBusy: llm.status === "generating",
  };
}
