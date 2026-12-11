"use client";

import { Check, Pencil, Trash2, X } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import type { AIMemoryEntry, AIMemoryKind } from "@/db/types";
import { AI_MEMORY_MAX_CONTENT } from "@/repositories/aiMemoryRepo";

import { SettingsRow, SettingsSection } from "../settings-ui";

const KIND_LABEL: Record<AIMemoryKind, string> = {
  category_rule: "Category rule",
  preference: "Preference",
  note: "Note",
};

interface AssistantMemorySectionProps {
  entries: AIMemoryEntry[];
  onUpdate: (id: string, content: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  id?: string;
}

/** Lists what the on-device assistant remembers; the page owns persistence and feedback. */
export function AssistantMemorySection({
  entries,
  onUpdate,
  onDelete,
  onClear,
  id,
}: AssistantMemorySectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [clearOpen, setClearOpen] = useState(false);

  const startEdit = (entry: AIMemoryEntry) => {
    setEditingId(entry.id);
    setDraft(entry.content);
  };

  const saveEdit = () => {
    if (editingId && draft.trim()) onUpdate(editingId, draft);
    setEditingId(null);
  };

  return (
    <SettingsSection
      title="Assistant memory"
      description="What the on-device assistant remembers about you. Stays on your devices and in your own backup."
      id={id}
    >
      {entries.map((entry) => (
        <div key={entry.id} className="space-y-1.5" data-cy="memory-entry" data-cy-kind={entry.kind}>
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">
              {KIND_LABEL[entry.kind]} · {entry.subject}
            </p>
            {editingId !== entry.id && (
              <div className="flex shrink-0 gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  aria-label={`Edit memory ${entry.subject}`}
                  data-cy="memory-edit"
                  onClick={() => startEdit(entry)}
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  aria-label={`Delete memory ${entry.subject}`}
                  data-cy="memory-delete"
                  onClick={() => onDelete(entry.id)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
          {editingId === entry.id ? (
            <div className="flex items-center gap-2">
              <Input
                value={draft}
                maxLength={AI_MEMORY_MAX_CONTENT}
                data-cy="memory-input"
                aria-label={`Memory content for ${entry.subject}`}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveEdit();
                  if (e.key === "Escape") setEditingId(null);
                }}
              />
              <Button size="icon" className="size-9" aria-label="Save memory" data-cy="memory-save" onClick={saveEdit}>
                <Check className="size-4" aria-hidden="true" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-9"
                aria-label="Cancel editing"
                onClick={() => setEditingId(null)}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <p className="text-sm" data-cy="memory-content">
              {entry.content}
            </p>
          )}
        </div>
      ))}

      <SettingsRow label="Clear memory" hint="Forget everything the assistant has learned, on all your devices">
        <Button
          size="sm"
          variant="outline"
          className="shrink-0"
          data-cy="memory-clear"
          onClick={() => setClearOpen(true)}
        >
          Clear
        </Button>
      </SettingsRow>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear assistant memory?</AlertDialogTitle>
            <AlertDialogDescription>
              The assistant will forget your category rules, preferences and notes. This also clears them on your
              other synced devices.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction data-cy="memory-clear-confirm" onClick={onClear}>
              Clear memory
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}
