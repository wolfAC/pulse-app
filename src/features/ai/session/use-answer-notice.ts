import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { answerEnded, answerStarted, askToNotify, notifyAnswer, onNotificationOpened } from "@/lib/notifications/answer-notification";

import { DOMAIN_CONFIG } from "../constants";
import type { ChatMessage } from "../hooks/use-assistant-chat";
import type { AIDomain } from "../types";

const DOMAINS = Object.keys(DOMAIN_CONFIG) as AIDomain[];
const BODY_LENGTH = 160;

interface Input {
  threads: Record<AIDomain, ChatMessage[]>;
  /** An answer is being written, or waits for the model to load. */
  busy: boolean;
  /** The topic on screen, or null. */
  view: AIDomain | null;
  /** Saves a topic's conversation and returns its id. */
  persist: (domain: AIDomain) => string | undefined;
}

/** Tells the person through the system when an answer is ready that they are not looking at. */
export function useAnswerNotice({ threads, busy, view, persist }: Input): void {
  const router = useRouter();
  const asked = useRef<{ domain: AIDomain; question: string } | null>(null);

  useEffect(() => {
    if (!busy) return;
    void askToNotify().catch((e) => console.error("[Assistant] Asking for notifications failed:", e));
    answerStarted();
    return answerEnded;
  }, [busy]);

  // While busy, remember which question is being answered; once done, look at what came of it.
  useEffect(() => {
    if (busy) {
      for (const d of DOMAINS) {
        const last = threads[d].at(-1);
        const question = threads[d].findLast((m) => m.role === "user");
        if (question && (last === question || last?.streaming || last?.scanning)) asked.current = { domain: d, question: question.id };
      }
      return;
    }
    const waiting = asked.current;
    if (!waiting) return;
    const thread = threads[waiting.domain];
    const answer = thread.at(-1);
    // The model is done a moment before its answer is checked and final: wait for that one.
    if (answer && (answer.id === waiting.question || answer.streaming || answer.scanning)) return;
    asked.current = null;
    if (answer?.role !== "assistant" || !thread.some((m) => m.id === waiting.question)) return;
    const looking = view === waiting.domain && document.visibilityState === "visible" && document.hasFocus();
    if (looking) return;

    const chat = persist(waiting.domain);
    const text = answer.content.replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();
    void notifyAnswer(
      `${DOMAIN_CONFIG[waiting.domain].label}: your answer is ready`,
      text.length > BODY_LENGTH ? `${text.slice(0, BODY_LENGTH)}…` : text || "Open the chat to go on.",
      `/assistant?domain=${waiting.domain}${chat ? `&chat=${chat}` : ""}`,
      (path) => router.push(path),
    ).catch((e) => console.error("[Assistant] The notification failed:", e));
  }, [busy, threads, view, persist, router]);
}

export function useOpenFromNotification(): void {
  const router = useRouter();
  useEffect(() => onNotificationOpened((path) => router.push(path)), [router]);
}
