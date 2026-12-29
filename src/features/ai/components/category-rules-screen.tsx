"use client";

import { ArrowLeft, Check, Tag, Tags } from "lucide-react";
import { useMemo, useState } from "react";

import { usePop } from "@/hooks/use-pop";
import { PlateScreen } from "@/components/layout/plate-screen";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { BigInput } from "@/components/ui/form-card";
import { Block, Row } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { SearchField } from "@/components/ui/search-field";
import type { AIMemoryEntry } from "@/db/types";
import { PageTitle } from "@/features/settings/components/page-title";
import { cn } from "@/lib/utils";
import { AI_MEMORY_MAX_CONTENT } from "@/repositories/aiMemoryRepo";

interface CategoryRulesScreenProps {
  /** Only the category rules; the page filters by kind. */
  entries: readonly AIMemoryEntry[];
  onBack: () => void;
  onUpdate: (id: string, content: string) => void;
  onDelete: (id: string) => void;
}

const ALL = "__all__";

const titleCase = (text: string) => text.replace(/\b\w/g, (c) => c.toUpperCase());

/** Presentational list of "merchant → category" rules with search and a category filter. The page owns saving and feedback. */
export function CategoryRulesScreen({ entries, onBack, onUpdate, onDelete }: CategoryRulesScreenProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const [editingId, setEditingId] = usePop("rule", { tapOnly: true });
  const editing = entries.find((e) => e.id === editingId) ?? null;
  const [draft, setDraft] = useState("");

  // Categories with how many rules use each, biggest first, so the filter doubles as a summary.
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) counts.set(e.content, (counts.get(e.content) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [entries]);

  // A deleted or renamed category can leave the filter pointing at nothing; fall back to All.
  const activeCategory = categories.some(([name]) => name === category) ? category : ALL;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((e) => activeCategory === ALL || e.content === activeCategory)
      .filter((e) => !q || e.subject.toLowerCase().includes(q) || e.content.toLowerCase().includes(q))
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [entries, query, activeCategory]);

  const saveEdit = () => {
    if (editing && draft.trim()) onUpdate(editing.id, draft);
    setEditingId(null);
  };

  return (
    <PlateScreen
      single
      heading="Learned"
      tools={
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Back" data-cy="category-rules-back" onClick={onBack}>
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Button>
      }
    >
      <PageTitle title="Category rules" sub="Where payments go" />
      <div data-cy="category-rules-screen">
        {entries.length === 0 ? (
          <div data-cy="category-rules-empty">
            <EmptyState icon={Tags} title="No category rules yet" description="Correct a category in the assistant and it will remember the merchant here." />
          </div>
        ) : (
          <Block title="Learned" lifted>
            <SearchField
              value={query}
              onChange={setQuery}
              onClear={() => setQuery("")}
              placeholder="Search merchants or categories"
              aria-label="Search category rules"
              data-cy="category-rules-search"
            />
            {categories.length > 1 && (
              <div role="group" aria-label="Filter by category" data-swipe-lock className="no-scrollbar mt-1.5 -mr-2.5 flex overflow-x-auto">
                {[[ALL, entries.length] as const, ...categories].map(([name, count]) => {
                  const selected = name === activeCategory;
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={selected}
                      data-cy="category-rules-chip"
                      data-cy-selected={selected}
                      onClick={() => setCategory(name)}
                      className={cn(
                        "flex h-11 shrink-0 cursor-pointer items-center gap-1.5 px-2.5 text-[0.9375rem] font-semibold outline-none focus-visible:underline",
                        selected ? "slant bg-foreground pr-6.5 text-background" : "text-muted-foreground",
                      )}
                    >
                      {name === ALL ? "All" : name}
                      <span className="tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {visible.length === 0 ? (
              <p className="py-3 text-muted-foreground" data-cy="category-rules-no-match">
                No rules match. Try another word, or All.
              </p>
            ) : (
              visible.map((entry) => (
                <Row
                  key={entry.id}
                  icon={Tag}
                  title={<span data-cy="category-rule-merchant">{titleCase(entry.subject)}</span>}
                  value={<span className="text-[0.9375rem] font-normal tracking-normal text-muted-foreground" data-cy="category-rule-category">{entry.content}</span>}
                  onOpen={() => {
                    setEditingId(entry.id);
                    setDraft(entry.content);
                  }}
                  openCy="category-rule-edit"
                  openLabel={`Edit category for ${entry.subject}`}
                  data-cy="category-rule"
                />
              ))
            )}
          </Block>
        )}
      </div>

      <ResponsiveDialog open={editing !== null} onOpenChange={(open) => !open && setEditingId(null)} asPage>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Where does {titleCase(editing?.subject ?? "")} go?</DialogTitle>
            <DialogDescription>The category for this merchant.</DialogDescription>
          </ResponsiveDialogHeader>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              saveEdit();
            }}
          >
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
              <BigInput
                value={draft}
                maxLength={AI_MEMORY_MAX_CONTENT}
                aria-label={`Category for ${editing?.subject}`}
                data-cy="category-rule-input"
                onChange={(e) => setDraft(e.target.value)}
              />
            </div>
            <ResponsiveDialogFooter>
              <Button type="submit" size="lg" icon={<Check />} disabled={!draft.trim()} data-cy="category-rule-save">
                Save category
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                data-cy="category-rule-delete"
                onClick={() => {
                  if (editing) onDelete(editing.id);
                  setEditingId(null);
                }}
              >
                Delete rule
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </PlateScreen>
  );
}
