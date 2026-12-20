import type { AIChatRecord, StoredChatMessage } from "@/db/types";

import type { ChatMessage } from "../hooks/use-assistant-chat";
import type { AIDomain } from "../types";

const TITLE_MAX = 60;

/** The conversation's title: the first thing the person said, trimmed to one short line. */
export function chatTitle(messages: readonly ChatMessage[]): string {
  const first = messages.find((m) => m.role === "user" && m.content.trim());
  const text = (first?.content ?? "New chat").replace(/\s+/g, " ").trim();
  return text.length > TITLE_MAX ? `${text.slice(0, TITLE_MAX - 1).trimEnd()}…` : text;
}

/** A conversation is worth saving once the person has said something and no reply is still being written. */
export function isSettled(messages: readonly ChatMessage[]): boolean {
  return messages.some((m) => m.role === "user") && !messages.some((m) => m.streaming || m.scanning);
}

/** Drops live-only fields (timers, spinners) so the stored copy is plain data. */
export function toStored(messages: readonly ChatMessage[]): StoredChatMessage[] {
  return messages.map(({ streaming: _s, startedAt: _t, scanning: _c, ...rest }) => ({ ...rest }));
}

/**
 * Brings a saved conversation back. Cards that were still waiting for a decision are closed:
 * what was on them is no longer in memory, so Save would act on stale values.
 */
export function fromStored(record: AIChatRecord): ChatMessage[] {
  return record.messages
    .map((raw) => {
      const m = { ...raw } as unknown as ChatMessage;
      if (m.draft && (m.draft.status === "open" || m.draft.status === "saving")) m.draft = { ...m.draft, status: "cancelled" };
      if (m.rule && (m.rule.status === "open" || m.rule.status === "saving")) m.rule = { ...m.rule, status: "dismissed" };
      if (m.plan && (m.plan.status === "open" || m.plan.status === "saving")) m.plan = { ...m.plan, status: "cancelled" };
      return m;
    })
    .filter((m) => m.role === "user" || m.content.trim() || m.draft || m.rule || m.plan);
}

export function newRecord(id: string, userEmail: string, domain: AIDomain, messages: readonly ChatMessage[], createdAt: number): AIChatRecord {
  return { id, userEmail, domain, title: chatTitle(messages), messages: toStored(messages), createdAt, updatedAt: Date.now() };
}
