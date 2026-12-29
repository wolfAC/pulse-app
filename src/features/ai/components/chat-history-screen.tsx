"use client";

import { MessageSquare, Plus, Trash2 } from "lucide-react";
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
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Row } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { AREAS } from "@/features/navigation/constants/areas";
import type { AIChatRecord } from "@/db/types";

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

const labelOf = (domain: string) => DOMAIN_CONFIG[domain as AIDomain]?.label ?? domain;
const countUserMessages = (chat: AIChatRecord) => chat.messages.filter((m) => m.role === "user").length;

/** Presentational list of saved conversations, laid out like the other screens. The assistant owns reading, opening and deleting them. */
export function ChatHistoryScreen({ onBack, chats, activeId, busy, onOpen, onNew, onDelete, onClearAll }: ChatHistoryScreenProps) {
  const [confirm, setConfirm] = useState<{ kind: "one"; chat: AIChatRecord } | { kind: "all" } | null>(null);

  const day = (t: number) => {
    const label = dayLabel(t);
    return label === "Today" || label === "Yesterday"
      ? label.toLowerCase()
      : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  };

  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onBack()}>
      <ResponsiveDialogContent data-cy="history-sheet">
        <ResponsiveDialogHeader>
          <DialogTitle>Which chat?</DialogTitle>
          <DialogDescription>Saved on this device only.</DialogDescription>
        </ResponsiveDialogHeader>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          {chats.length === 0 ? (
            <p className="py-3" data-cy="history-empty">No chats yet. Ask something and it shows up here.</p>
          ) : (
            chats.map((chat) => {
              const questions = countUserMessages(chat);
              return (
                <Row
                  key={chat.id}
                  icon={AREAS.find((a) => a.id === chat.domain)?.icon ?? MessageSquare}
                  title={chat.title}
                  sub={`${labelOf(chat.domain)}, ${day(chat.updatedAt)}, ${questions} ${questions === 1 ? "question" : "questions"}`}
                  onOpen={busy ? undefined : () => onOpen(chat)}
                  openCy="history-open"
                  data-cy="history-item"
                  data-cy-active={chat.id === activeId}
                  end={
                    <Button type="button" variant="ghost" size="icon" className="-mr-2 size-11" aria-label={`Delete conversation: ${chat.title}`} data-cy="history-delete" disabled={busy} onClick={() => setConfirm({ kind: "one", chat })}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  }
                />
              );
            })
          )}
        </div>
        <ResponsiveDialogFooter>
          <Button size="lg" icon={<Plus />} data-cy="history-new" disabled={busy} onClick={onNew}>
            New chat
          </Button>
          <Button variant="ghost" data-cy="history-clear" disabled={busy || chats.length === 0} onClick={() => setConfirm({ kind: "all" })}>
            Clear all
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === "all" ? "Delete all chats?" : "Delete this chat?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "all"
                ? "Every saved conversation on this device will be removed. Anything you already saved to your trackers stays."
                : "It will be removed from this device. Anything you already saved to your trackers stays."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-cy="history-confirm-cancel">Keep</AlertDialogCancel>
            <AlertDialogAction
              tone="danger"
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
    </ResponsiveDialog>
  );
}
