"use client";

import { cn } from "@/lib/utils";

import type { AIDomain } from "../types";
import type { AnswerSource, ChatMessage } from "../hooks/use-assistant-chat";

interface ChatThreadProps {
  messages: ChatMessage[];
  domainLabel: string;
  /** Epoch ms of the analytics the answers are based on. */
  dataUpdatedAt?: number;
  domain: AIDomain;
}

function sourceLine(source: AnswerSource | undefined, domainLabel: string, updatedAt?: number): string | null {
  switch (source) {
    case "model": {
      const when = updatedAt ? `, updated ${new Date(updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "";
      return `Written by the on-device model from your ${domainLabel.toLowerCase()} summary${when}.`;
    }
    case "shortcut":
      return "Answered directly from your data. No AI model was used.";
    case "fallback":
      return "The model's answer couldn't be checked against your data, so these are your figures instead.";
    case "guardrail":
      return "Not answered by the AI model.";
    default:
      return null;
  }
}

/** Presentational list of messages with a source line under each assistant reply. */
export function ChatThread({ messages, domainLabel, dataUpdatedAt, domain }: ChatThreadProps) {
  return (
    <ol className="space-y-3" data-cy="chat-thread" data-cy-domain={domain} aria-live="polite">
      {messages.map((message) => {
        const isUser = message.role === "user";
        const source = isUser ? null : sourceLine(message.source, domainLabel, dataUpdatedAt);
        return (
          <li
            key={message.id}
            data-cy="chat-message"
            data-cy-role={message.role}
            data-cy-source={message.source}
            className={cn("flex", isUser ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[85%] space-y-1 rounded-2xl px-3.5 py-2.5 text-sm",
                isUser ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              <p className="whitespace-pre-wrap" data-cy="chat-message-text">
                {message.content || (message.streaming ? "…" : "")}
              </p>
              {message.stopped && <p className="text-xs opacity-70">Stopped.</p>}
              {source && !message.streaming && (
                <p className="text-xs text-muted-foreground" data-cy="chat-source">
                  {source}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
