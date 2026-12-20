"use client";

import { MessageSquare, SquarePen, Trash2 } from "lucide-react";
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { AIChatRecord } from "@/db/types";
import { cn } from "@/lib/utils";

import { DOMAIN_CONFIG } from "../constants";
import type { AIDomain } from "../types";

interface ChatHistorySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

/** Presentational list of saved conversations. The screen owns reading, opening and deleting them. */
export function ChatHistorySheet({ open, onOpenChange, chats, activeId, busy, onOpen, onNew, onDelete, onClearAll }: ChatHistorySheetProps) {
  const [confirm, setConfirm] = useState<{ kind: "one"; chat: AIChatRecord } | { kind: "all" } | null>(null);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="safe-top flex w-full flex-col gap-0 p-0 pb-[env(safe-area-inset-bottom)] sm:max-w-md" data-cy="history-sheet">
          <SheetHeader className="space-y-1 border-b px-5 py-4 text-left">
            <SheetTitle>Chat history</SheetTitle>
            <SheetDescription>Saved on this device only. It is never uploaded or synced.</SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-3 py-3">
            {chats.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center" data-cy="history-empty">
                <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden="true">
                  <MessageSquare className="size-5" />
                </span>
                <p className="text-sm font-medium">No conversations yet</p>
                <p className="text-sm text-muted-foreground">Ask the assistant something and it will show up here.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {group(chats).map((g) => (
                  <section key={g.label} aria-label={g.label} className="space-y-1">
                    <h3 className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.label}</h3>
                    <ul className="space-y-1">
                      {g.chats.map((chat) => (
                        <li key={chat.id} className="flex items-center gap-1" data-cy="history-item" data-cy-active={chat.id === activeId}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onOpen(chat)}
                            className={cn(
                              "flex min-h-14 min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                              chat.id === activeId && "bg-muted",
                            )}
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

          <div className="grid grid-cols-2 gap-2 border-t px-5 py-4">
            <Button type="button" className="h-11" data-cy="history-new" disabled={busy} onClick={onNew}>
              <SquarePen className="mr-2 size-4" aria-hidden="true" />
              New chat
            </Button>
            <Button type="button" variant="outline" className="h-11" data-cy="history-clear" disabled={busy || chats.length === 0} onClick={() => setConfirm({ kind: "all" })}>
              Clear all
            </Button>
          </div>
        </SheetContent>
      </Sheet>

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
