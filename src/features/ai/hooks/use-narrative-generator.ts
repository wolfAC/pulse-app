"use client";

import { useEffect, useRef } from "react";

import type { NarrativeModule } from "@/repositories/aiInsightsRepo";

import type { AIDomain } from "../types";
import { buildDomainContext, withCurrency, type AnalyticsInput } from "../utils/ai-context";
import { verifyNumbers } from "../utils/number-verifier";
import { buildMessages } from "../utils/prompts";
import { toLocalDate } from "../utils/transaction-draft";
import type { NarrativeEntry } from "./queries";
import type { UseLLMResult } from "./use-llm";

const NARRATIVE_DOMAINS: NarrativeModule[] = ["finance", "health", "performance"];
const NARRATIVE_QUESTION = "Summarise the most notable points in two short sentences.";

/** A summary is fresh for the rest of the local day it was written on. */
export const isNarrativeFresh = (entry: NarrativeEntry | undefined, now: Date = new Date()): boolean =>
  !!entry && toLocalDate(new Date(entry.createdAt)) === toLocalDate(now);

interface Options {
  llm: UseLLMResult;
  analytics: AnalyticsInput | null | undefined;
  email: string | undefined;
  narratives: Partial<Record<string, NarrativeEntry>>;
  /** True while the user's own question is waiting or being answered; summaries never get in its way. */
  blocked: boolean;
  save: (input: { userEmail: string; module: NarrativeModule; content: string }) => Promise<unknown>;
  /** The currency chosen in Settings, so money in a summary is written in it. */
  currency?: string;
}

/**
 * Writes the dashboard's AI summaries. It only runs when the model is already loaded (the
 * dashboard itself never downloads or loads a model), one topic at a time and at most once per
 * topic per day. A summary whose numbers cannot be found in the facts is thrown away, so the
 * dashboard keeps its rule-based insights.
 */
export function useNarrativeGenerator({ llm, analytics, email, narratives, blocked, save, currency }: Options) {
  const llmRef = useRef(llm);
  llmRef.current = llm;
  const saveRef = useRef(save);
  saveRef.current = save;
  const running = useRef(false);
  /** Topics already tried today (success or not), so a failed summary is not retried in a loop. */
  const tried = useRef(new Set<string>());

  useEffect(() => {
    if (!email || !analytics || blocked || running.current || llm.status !== "ready") return;
    const today = toLocalDate(new Date());
    const next = NARRATIVE_DOMAINS.find(
      (d) =>
        !isNarrativeFresh(narratives[d]) &&
        !tried.current.has(`${today}|${email}|${d}`) &&
        buildDomainContext(d as AIDomain, analytics).hasData,
    );
    if (!next) return;

    running.current = true;
    tried.current.add(`${today}|${email}|${next}`);
    const facts = withCurrency(buildDomainContext(next as AIDomain, analytics), next as AIDomain, currency);
    void (async () => {
      try {
        // In the background: it must not look like the person's own reply, and it steps aside for one.
        const text = await llmRef.current.chatInBackground(
          buildMessages(next as AIDomain, NARRATIVE_QUESTION, facts.text),
          () => {},
          { temperature: 0.3, maxTokens: 120 },
        );
        if (text === null || !text.trim()) return;
        if (!verifyNumbers(text, facts.text, NARRATIVE_QUESTION).ok) return;
        await saveRef.current({ userEmail: email, module: next, content: text.trim() });
      } catch {
        // A summary is a nice-to-have; the dashboard falls back to its rule-based insights.
      } finally {
        running.current = false;
      }
    })();
  }, [analytics, blocked, currency, email, llm.status, narratives]);
}
