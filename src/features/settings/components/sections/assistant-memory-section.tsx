"use client";

import { Check, Download, Tag, User, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { usePop, usePopOpen } from "@/hooks/use-pop";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Block, Row } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { LinkRow } from "../settings-ui";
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
import { Textarea } from "@/components/ui/textarea";
import type { AIMemoryEntry } from "@/db/types";
import { parseRules, renderRules, type RuleParseResult } from "@/features/ai/utils/rules-markdown";
import { RULE_KIND_ORDER, ruleKindLabel, type RuleInput } from "@/features/ai/utils/rules";
import { AI_MEMORY_MAX_CONTENT } from "@/repositories/aiMemoryRepo";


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
const KIND_ICONS: Partial<Record<AIMemoryEntry["kind"], LucideIcon>> = { category_rule: Tag, preference: User };

export function AssistantMemorySection({
  entries,
  onUpdate,
  onDelete,
  onClear,
  onExport,
  onImport,
  id,
}: AssistantMemorySectionProps) {
  const [editingId, setEditingId] = usePop("rule", { tapOnly: true });
  const editing = entries.find((e) => e.id === editingId) ?? null;
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [markdownOpen, setMarkdownOpen] = usePopOpen("rules-text");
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
    if (editing && draft.trim()) onUpdate(editing.id, draft);
    setEditingId(null);
  };
  const added = (entry: AIMemoryEntry) => new Date(entry.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

  return (
    <Block title="Rules" id={id} lifted>
      {groupByKind(entries).map((group) => (
        <div key={group.kind} data-cy="rules-group" data-cy-kind={group.kind}>
          <p className="pt-3 text-[0.9375rem] font-semibold text-muted-foreground">{ruleKindLabel(group.kind)}</p>
          {group.items.map((entry) => (
            <Row
              key={entry.id}
              icon={KIND_ICONS[entry.kind] ?? Tag}
              title={<span data-cy="memory-content">{entry.content}</span>}
              sub={`${entry.subject}, added on ${added(entry)}`}
              onOpen={() => startEdit(entry)}
              openCy="memory-edit"
              openLabel={`Edit memory ${entry.subject}`}
              data-cy="memory-entry"
              data-cy-kind={entry.kind}
            />
          ))}
        </div>
      ))}
      {entries.length === 0 && <p className="py-3 text-muted-foreground">Nothing taught yet. Tell the assistant to remember something.</p>}

      <div className="pt-4">
        <LinkRow
          title="Category rules"
          value={<span data-cy="rules-category-count">{categoryCount}</span>}
          openCy="rules-category-menu"
          onOpen={() => router.push("/settings/assistant-rules/categories")}
        />
        <LinkRow title="Rules as text" openCy="rules-view" onOpen={() => setMarkdownOpen(true)} />
        <LinkRow title="Forget all rules" danger openCy="memory-clear" onOpen={() => setClearOpen(true)} />
      </div>

      <ResponsiveDialog open={editing !== null} onOpenChange={(open) => !open && setEditingId(null)} asPage>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>What should it know?</DialogTitle>
            <DialogDescription>{editing?.subject}</DialogDescription>
          </ResponsiveDialogHeader>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              saveEdit();
            }}
          >
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
              <Textarea
                value={draft}
                maxLength={AI_MEMORY_MAX_CONTENT}
                data-cy="memory-input"
                aria-label={`Memory content for ${editing?.subject}`}
                onChange={(e) => setDraft(e.target.value)}
              />
            </div>
            <ResponsiveDialogFooter>
              <Button type="submit" size="lg" icon={<Check />} disabled={!draft.trim()} data-cy="memory-save">
                Save rule
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                data-cy="memory-delete"
                onClick={() => {
                  if (editing) onDelete(editing.id);
                  setEditingId(null);
                }}
              >
                Delete
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ResponsiveDialog open={markdownOpen} onOpenChange={setMarkdownOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Your rules as text</DialogTitle>
            <DialogDescription>Change them in any app and bring them back.</DialogDescription>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            <Textarea readOnly rows={14} value={markdown} className="font-mono text-[0.8125rem]" data-cy="rules-markdown" aria-label="Rules as markdown" />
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
          <ResponsiveDialogFooter>
            <Button size="lg" icon={<Download />} data-cy="rules-export" onClick={() => onExport(markdown)}>
              Save as a file
            </Button>
            <div className="flex justify-center gap-2">
              <Button variant="ghost" data-cy="rules-copy" onClick={() => void navigator.clipboard?.writeText(markdown)}>
                Copy
              </Button>
              <Button variant="ghost" data-cy="rules-import" onClick={() => fileRef.current?.click()}>
                Import a file
              </Button>
            </div>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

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
            <AlertDialogTitle>Forget all rules?</AlertDialogTitle>
            <AlertDialogDescription>
              Starts over on all devices. Your data stays.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep them</AlertDialogCancel>
            <AlertDialogAction tone="danger" data-cy="memory-clear-confirm" onClick={onClear}>
              Forget them
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Block>
  );
}
