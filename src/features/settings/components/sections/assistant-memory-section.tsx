"use client";

import { Check, ChevronRight, Download, Eraser, Eye, Pencil, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AIMemoryEntry } from "@/db/types";
import { parseRules, renderRules, type RuleParseResult } from "@/features/ai/utils/rules-markdown";
import { RULE_KIND_ORDER, ruleKindLabel, type RuleInput } from "@/features/ai/utils/rules";
import { AI_MEMORY_MAX_CONTENT } from "@/repositories/aiMemoryRepo";

import { SettingsRow, SettingsSection } from "../settings-ui";

/** Category rules have their own screen, so they are left out of the groups listed here. */
const MENU_KINDS: readonly string[] = ["category_rule"];

/** Groups entries by type in a fixed order; kinds this version does not know come last. */
function groupByKind(entries: AIMemoryEntry[]): { kind: string; items: AIMemoryEntry[] }[] {
  const known = RULE_KIND_ORDER.filter((kind) => !MENU_KINDS.includes(kind)).map((kind) => ({ kind: kind as string, items: entries.filter((e) => e.kind === kind) }));
  const other = entries.filter((e) => !RULE_KIND_ORDER.includes(e.kind));
  return [...known, { kind: "other", items: other }].filter((g) => g.items.length > 0);
}

interface AssistantMemorySectionProps {
  entries: AIMemoryEntry[];
  onUpdate: (id: string, content: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  /** Receives the markdown text so the page can save it as a file. */
  onExport: (markdown: string) => void;
  /** Saves rules read from a markdown file; the page owns the write and the feedback. */
  onImport: (rules: RuleInput[]) => void;
  id?: string;
}

/** Lists what the on-device assistant remembers; the page owns persistence and feedback. */
export function AssistantMemorySection({
  entries,
  onUpdate,
  onDelete,
  onClear,
  onExport,
  onImport,
  id,
}: AssistantMemorySectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [markdownOpen, setMarkdownOpen] = useState(false);
  const [imported, setImported] = useState<RuleParseResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const markdown = renderRules(entries);
  const categoryCount = entries.filter((e) => e.kind === "category_rule").length;

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setImported(parseRules(await file.text()));
  };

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
      title="Assistant rules"
      description="Rules the on-device assistant follows. They stay on your devices and in your own backup."
      id={id}
    >
      <Link
        href="/settings/assistant-rules/categories"
        className="flex min-h-11 items-center justify-between gap-4 rounded-md transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-cy="rules-category-menu"
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium">Category rules</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground" data-cy="rules-category-count">
            {categoryCount === 0
              ? "Merchants the assistant files under a category"
              : `${categoryCount} merchant${categoryCount === 1 ? "" : "s"} filed under a category`}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>

      {groupByKind(entries).map((group) => (
        <div key={group.kind} className="space-y-3" data-cy="rules-group" data-cy-kind={group.kind}>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {ruleKindLabel(group.kind)}
          </p>
          {group.items.map((entry) => (
            <div key={entry.id} className="space-y-1.5" data-cy="memory-entry" data-cy-kind={entry.kind}>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">
                  {entry.subject}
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
        </div>
      ))}

      <SettingsRow label="Rules as text" hint="View, copy, save or import your rules as a markdown file">
        <div className="flex shrink-0 gap-2">
          <Button size="icon" variant="outline" className="size-11" title="View" data-cy="rules-view" onClick={() => setMarkdownOpen(true)}>
            <Eye className="size-4" aria-hidden="true" />
            <span className="sr-only">View</span>
          </Button>
          <Button size="icon" variant="outline" className="size-11" title="Export" data-cy="rules-export" onClick={() => onExport(markdown)}>
            <Upload className="size-4" aria-hidden="true" />
            <span className="sr-only">Export</span>
          </Button>
          <Button size="icon" variant="outline" className="size-11" title="Import" data-cy="rules-import" onClick={() => fileRef.current?.click()}>
            <Download className="size-4" aria-hidden="true" />
            <span className="sr-only">Import</span>
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.txt,text/markdown,text/plain"
            className="hidden"
            data-cy="rules-import-input"
            onChange={(e) => {
              void readFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </SettingsRow>

      <SettingsRow label="Clear memory" hint="Forget everything the assistant has learned, on all your devices">
        <Button
          size="icon"
          variant="outline"
          className="size-11 shrink-0"
          title="Clear memory"
          data-cy="memory-clear"
          onClick={() => setClearOpen(true)}
        >
          <Eraser className="size-4" aria-hidden="true" />
          <span className="sr-only">Clear</span>
        </Button>
      </SettingsRow>

      <Dialog open={markdownOpen} onOpenChange={setMarkdownOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assistant rules</DialogTitle>
            <DialogDescription>Your rules as markdown. Copy it, or use Export to save it as a file.</DialogDescription>
          </DialogHeader>
          <Textarea
            readOnly
            rows={14}
            value={markdown}
            className="font-mono text-xs"
            data-cy="rules-markdown"
            aria-label="Rules as markdown"
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              data-cy="rules-copy"
              onClick={() => void navigator.clipboard?.writeText(markdown)}
            >
              Copy
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={imported !== null} onOpenChange={(open) => !open && setImported(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {imported?.rules.length
                ? `Import ${imported.rules.length} rule${imported.rules.length === 1 ? "" : "s"}?`
                : "Nothing to import"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {imported?.rules.length
                ? "Rules with the same name are replaced. Nothing else is changed."
                : "No valid rules were found in this file."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {!!imported?.errors.length && (
            <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-destructive" data-cy="rules-import-errors">
              {imported.errors.slice(0, 8).map((error) => (
                <li key={error.line}>
                  Line {error.line}: {error.reason}
                </li>
              ))}
              {imported.errors.length > 8 && <li>…and {imported.errors.length - 8} more</li>}
            </ul>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {!!imported?.rules.length && (
              <AlertDialogAction
                data-cy="rules-import-confirm"
                onClick={() => {
                  onImport(imported.rules);
                  setImported(null);
                }}
              >
                Import
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear assistant memory?</AlertDialogTitle>
            <AlertDialogDescription>
              The assistant will forget all your rules. This also clears them on your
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
