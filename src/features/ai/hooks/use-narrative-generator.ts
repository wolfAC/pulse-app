"use client";

import { useEffect, useRef, useState } from "react";

import {
  candidateSignature,
  collectCandidates,
  FOCUS_GRAMMAR,
  FOCUS_SIZE,
  focusJsonSchema,
  focusMessages,
  parseFocusReply,
} from "../../insights/utils/focus";
import type { FocusPick, NarrativeModule } from "@/repositories/aiInsightsRepo";

import type { AIDomain } from "../types";
import { buildSummaryContext, type AnalyticsInput } from "../utils/ai-context";
import { verifyNumbers } from "../utils/number-verifier";
import { buildMessages } from "../utils/prompts";
import { toLocalDate } from "../utils/transaction-draft";
import type { NarrativeEntry } from "./queries";
import type { UseLLMResult } from "./use-llm";

export const NARRATIVE_DOMAINS: NarrativeModule[] = ["finance", "health", "performance", "habits", "goals"];
/** Two sentences: what stands out, then one thing to do. Numbers are still checked against the facts. */
const NARRATIVE_QUESTION = "In two short sentences: say what stands out most, then suggest one small, concrete next step.";

/** A summary is fresh for the rest of the local day it was written on. */
export const isNarrativeFresh = (entry: NarrativeEntry | undefined, now: Date = new Date()): boolean =>
  !!entry && toLocalDate(new Date(entry.createdAt)) === toLocalDate(now);

/** A pick is fresh for the rest of the day, and only for the set of insights it was made from. */
export const isFocusFresh = (focus: FocusPick | null | undefined, signature: string, now: Date = new Date()): boolean =>
  !!focus && focus.signature === signature && toLocalDate(new Date(focus.createdAt)) === toLocalDate(now);

interface Options {
  llm: UseLLMResult;
  analytics: AnalyticsInput | null | undefined;
  email: string | undefined;
  narratives: Partial<Record<string, NarrativeEntry>>;
  /** The model's earlier pick of which insights matter most. */
  focus?: FocusPick | null;
  /** True while the user's own question is waiting or being answered; summaries never get in its way. */
  blocked: boolean;
  save: (input: { userEmail: string; module: NarrativeModule; content: string }) => Promise<unknown>;
  saveFocus?: (input: { userEmail: string; signature: string; texts: string[] }) => Promise<unknown>;
  /** The currency chosen in Settings, so money in a summary is written in it. */
  currency?: string;
}

/**
 * Writes the dashboard's AI summaries and picks the insights that matter most. It only runs when
 * the model is already loaded (the page that uses it decides when that is), one job at a time and
 * at most once per job per day. A summary whose numbers cannot be found in the facts is thrown
 * away, and a pick is only numbers that code range-checks, so the dashboard falls back to its
 * rule-based insights whenever the model gets something wrong.
 *
 * Returns `idle: true` when nothing is left to try, so a caller that loaded the model just for this
 * can unload it.
 */
export function useNarrativeGenerator({ llm, analytics, email, narratives, focus, blocked, save, saveFocus, currency }: Options) {
  const llmRef = useRef(llm);
  llmRef.current = llm;
  const saveRef = useRef(save);
  saveRef.current = save;
  const saveFocusRef = useRef(saveFocus);
  saveFocusRef.current = saveFocus;
  const running = useRef(false);
  /** Jobs already tried today (success or not), so a failed one is not retried in a loop. */
  const tried = useRef(new Set<string>());
  const [idle, setIdle] = useState(false);
  /** Bumped after a job that saved nothing, so the effect looks for the next job. */
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!email || !analytics || blocked || running.current || llm.status !== "ready") return;
    const today = toLocalDate(new Date());

    const nextSummary = NARRATIVE_DOMAINS.find(
      (d) =>
        !isNarrativeFresh(narratives[d]) &&
        !tried.current.has(`${today}|${email}|${d}`) &&
        buildSummaryContext(d, analytics).hasData,
    );

    const candidates = collectCandidates(analytics);
    const signature = candidateSignature(candidates);
    // With three or fewer insights there is nothing to choose between, so the model is not asked.
    const wantsFocus =
      !!saveFocusRef.current &&
      candidates.length > FOCUS_SIZE &&
      !isFocusFresh(focus, signature) &&
      !tried.current.has(`${today}|${email}|focus|${signature}`);

    if (!nextSummary && !wantsFocus) {
      setIdle(true);
      return;
    }
    setIdle(false);
    running.current = true;

    void (async () => {
      try {
        if (nextSummary) {
          tried.current.add(`${today}|${email}|${nextSummary}`);
          const facts = buildSummaryContext(nextSummary, analytics, currency);
          // Habits and goals have no chat tab of their own; they borrow the performance wording.
          const promptDomain: AIDomain = nextSummary === "habits" || nextSummary === "goals" ? "performance" : nextSummary;
          // In the background: it must not look like the person's own reply, and it steps aside for one.
          const text = await llmRef.current.chatInBackground(
            buildMessages(promptDomain, NARRATIVE_QUESTION, facts.text),
            () => {},
            { temperature: 0.3, maxTokens: 120 },
          );
          if (text === null || !text.trim()) return;
          if (!verifyNumbers(text, facts.text, NARRATIVE_QUESTION).ok) return;
          await saveRef.current({ userEmail: email, module: nextSummary, content: text.trim() });
        } else {
          tried.current.add(`${today}|${email}|focus|${signature}`);
          const reply = await llmRef.current.chatInBackground(focusMessages(candidates), () => {}, {
            temperature: 0,
            maxTokens: 24,
            grammar: FOCUS_GRAMMAR,
            jsonSchema: focusJsonSchema(candidates.length),
          });
          const picked = reply === null ? null : parseFocusReply(reply, candidates.length);
          if (!picked) return;
          await saveFocusRef.current?.({ userEmail: email, signature, texts: picked.map((i) => candidates[i].text) });
        }
      } catch {
        // A summary or a pick is a nice-to-have; the dashboard falls back to its rule-based insights.
      } finally {
        running.current = false;
        setTick((n) => n + 1);
      }
    })();
  }, [analytics, blocked, currency, email, focus, llm.status, narratives, tick]);

  return { idle };
}
