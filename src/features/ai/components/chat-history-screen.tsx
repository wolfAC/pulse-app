"use client";

import { MessageSquare, SquarePen, Trash2, X } from "lucide-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import type { AIChatRecord } from "@/db/types";
import { cn } from "@/lib/utils";

import { DOMAIN_CONFIG } from "../constants";
import type { AIDomain } from "../types";

interface ChatHistoryScreenProps {
  /** Return to the chat. */
  onBack: () => void;
  chats: readonly AIChatRecord[];
  /** The conversation currently open, if it has been saved. */
  activeId: string | null;
  /** Opening or deleting is paused while the assistant is answering. */
  busy: boolean;
  onOpen: (chat: AIChatRecord) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

/** "Today", "Yesterday", or the date: the heading a conversation is listed under. */
function dayLabel(timestamp: number, now = Date.now()): string {
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const diff = Math.round((day(now) - day(timestamp)) / 86_400_000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return "This week";
  return new Date(timestamp).toLocaleDateString([], { month: "short", year: "numeric" });
}

function group(chats: readonly AIChatRecord[]): Array<{ label: string; chats: AIChatRecord[] }> {
  const groups: Array<{ label: string; chats: AIChatRecord[] }> = [];
  for (const chat of chats) {
    const label = dayLabel(chat.updatedAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.chats.push(chat);
    else groups.push({ label, chats: [chat] });
  }
  return groups;
}

const labelOf = (domain: string) => DOMAIN_CONFIG[domain as AIDomain]?.label ?? domain;
const countUserMessages = (chat: AIChatRecord) => chat.messages.filter((m) => m.role === "user").length;

/** Presentational list of saved conversations, laid out like the other screens. The assistant owns reading, opening and deleting them. */
export function ChatHistoryScreen({ onBack, chats, activeId, busy, onOpen, onNew, onDelete, onClearAll }: ChatHistoryScreenProps) {
  const { isMobile } = useMobileContext();
  const [confirm, setConfirm] = useState<{ kind: "one"; chat: AIChatRecord } | { kind: "all" } | null>(null);

  return (
    <>
      <div
        // Same page frame as the other screens; on phones the floating bottom bar needs room.
        className={`flex h-full flex-col overflow-hidden animate-in fade-in-0 duration-200 px-4 pt-4 lg:px-6 lg:pt-6 ${isMobile ? "pb-dock" : ""}`}
        data-cy="history-sheet"
      >
        <PageHeader
          title="Chat history"
          description="Saved on this device only. Never uploaded or synced."
          className="mb-4 lg:mb-6"
          action={
            <div className="-my-1.5 flex shrink-0 items-center">
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Clear all conversations" data-cy="history-clear" disabled={busy || chats.length === 0} onClick={() => setConfirm({ kind: "all" })}>
                <Trash2 className="size-5" aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="New chat" data-cy="history-new" disabled={busy} onClick={onNew}>
                <SquarePen className="size-5" aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Back to assistant" data-cy="history-back" onClick={onBack}>
                <X className="size-5" aria-hidden="true" />
              </Button>
            </div>
          }
        />

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain no-scrollbar pb-4">
          {chats.length === 0 ? (
            <div className="h-full" data-cy="history-empty">
              <EmptyState centered icon={MessageSquare} title="No conversations yet" description="Ask the assistant something and it will show up here." />
            </div>
          ) : (
            <div className="mx-auto w-full max-w-2xl space-y-5 lg:max-w-4xl">
              {group(chats).map((g) => (
                <section key={g.label} aria-label={g.label} className="space-y-2">
                  <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.label}</h2>
                  <ul className="space-y-2">
                    {g.chats.map((chat) => (
                      <li
                        key={chat.id}
                        data-glass=""
                        className={cn(
                          "flex items-center gap-1 rounded-2xl border border-border bg-card/60 pr-1 shadow-surface",
                          chat.id === activeId && "border-primary bg-primary/5",
                        )}
                        data-cy="history-item"
                        data-cy-active={chat.id === activeId}
                      >
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onOpen(chat)}
                          className="flex min-h-16 min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                          data-cy="history-open"
                        >
                          <span className="truncate text-sm font-medium">{chat.title}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {labelOf(chat.domain)} · {countUserMessages(chat)} {countUserMessages(chat) === 1 ? "question" : "questions"} ·{" "}
                            {new Date(chat.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                          </span>
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-11 shrink-0 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete conversation: ${chat.title}`}
                          data-cy="history-delete"
                          disabled={busy}
                          onClick={() => setConfirm({ kind: "one", chat })}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === "all" ? "Delete all conversations?" : "Delete this conversation?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "all"
                ? "Every saved conversation on this device will be removed. Anything you already saved to your trackers stays."
                : "It will be removed from this device. Anything you already saved to your trackers stays."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-cy="history-confirm-cancel">Keep</AlertDialogCancel>
            <AlertDialogAction
              data-cy="history-confirm-delete"
              onClick={() => {
                if (confirm?.kind === "all") onClearAll();
                else if (confirm?.kind === "one") onDelete(confirm.chat.id);
                setConfirm(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
