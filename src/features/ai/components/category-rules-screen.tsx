"use client";

import { ArrowLeft, Check, Pencil, SearchX, Tags, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SearchField } from "@/components/ui/search-field";
import { useMobileContext } from "@/contexts/mobile-context";
import type { AIMemoryEntry } from "@/db/types";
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

const initials = (subject: string) =>
  subject
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

const titleCase = (text: string) => text.replace(/\b\w/g, (c) => c.toUpperCase());

/** Presentational list of "merchant → category" rules with search and a category filter. The page owns saving and feedback. */
export function CategoryRulesScreen({ entries, onBack, onUpdate, onDelete }: CategoryRulesScreenProps) {
  const { isMobile } = useMobileContext();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const [editingId, setEditingId] = useState<string | null>(null);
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
    if (editingId && draft.trim()) onUpdate(editingId, draft);
    setEditingId(null);
  };

  const filtering = query.trim() !== "" || activeCategory !== ALL;

  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden px-4 pt-4 animate-in fade-in-0 slide-in-from-right-4 duration-300 lg:px-6 lg:pt-6",
        isMobile && "pb-dock",
      )}
      data-cy="category-rules-screen"
    >
      <PageHeader
        title="Category rules"
        description="When a merchant shows up, the assistant files it under the category you chose."
        className="mb-4 lg:mb-5"
        action={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1 size-11 shrink-0"
            aria-label="Back"
            data-cy="category-rules-back"
            onClick={onBack}
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-2xl space-y-3 lg:max-w-4xl">
        <SearchField
          value={query}
          onChange={setQuery}
          onClear={() => setQuery("")}
          placeholder="Search merchants or categories"
          aria-label="Search category rules"
          data-cy="category-rules-search"
          className="h-11"
        />

        {categories.length > 1 && (
          <div
            role="group"
            aria-label="Filter by category"
            className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0"
          >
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
                    "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
                    selected
                      ? "border-primary bg-primary text-primary-foreground shadow-surface"
                      : "border-border bg-card/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  {name === ALL ? "All" : name}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs tabular-nums",
                      selected ? "bg-primary-foreground/20" : "bg-muted",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="no-scrollbar mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
        {entries.length === 0 ? (
          <div className="h-full" data-cy="category-rules-empty">
            <EmptyState
              centered
              icon={Tags}
              title="No category rules yet"
              description="Correct a category in the assistant and it will remember the merchant here."
            />
          </div>
        ) : visible.length === 0 ? (
          <div className="h-full" data-cy="category-rules-no-match">
            <EmptyState
              centered
              icon={SearchX}
              title="No rules match"
              description={filtering ? "Try another word or switch the category filter back to All." : ""}
            />
          </div>
        ) : (
          <ul className="mx-auto w-full max-w-2xl space-y-2 lg:max-w-4xl" aria-label="Category rules">
            {visible.map((entry) => {
              const editing = editingId === entry.id;
              return (
                <li
                  key={entry.id}
                  data-glass=""
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card/60 p-3 shadow-surface"
                  data-cy="category-rule"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary"
                  >
                    {initials(entry.subject)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" data-cy="category-rule-merchant">
                      {titleCase(entry.subject)}
                    </p>
                    {editing ? (
                      <Input
                        autoFocus
                        value={draft}
                        maxLength={AI_MEMORY_MAX_CONTENT}
                        className="mt-1 h-9"
                        aria-label={`Category for ${entry.subject}`}
                        data-cy="category-rule-input"
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                      />
                    ) : (
                      <p className="mt-0.5 truncate text-sm text-primary" data-cy="category-rule-category">
                        {entry.content}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center">
                    {editing ? (
                      <>
                        <Button size="icon" className="size-10" aria-label="Save category" data-cy="category-rule-save" onClick={saveEdit}>
                          <Check className="size-4" aria-hidden="true" />
                        </Button>
                        <Button size="icon" variant="ghost" className="size-10" aria-label="Cancel editing" onClick={() => setEditingId(null)}>
                          <X className="size-4" aria-hidden="true" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-10"
                          aria-label={`Edit category for ${entry.subject}`}
                          data-cy="category-rule-edit"
                          onClick={() => {
                            setEditingId(entry.id);
                            setDraft(entry.content);
                          }}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-10 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete rule for ${entry.subject}`}
                          data-cy="category-rule-delete"
                          onClick={() => onDelete(entry.id)}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
