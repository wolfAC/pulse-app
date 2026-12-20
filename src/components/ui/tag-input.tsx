"use client";

import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  /** Quick picks, shown under a "Show suggestions" toggle. */
  suggestions?: readonly string[];
  id?: string;
  dataCy?: string;
  /** Tint of the chips and the field outline (same idea as the Performance highlights). */
  chipClass?: string;
  inputClass?: string;
  maxTags?: number;
  className?: string;
}

/**
 * A list of short tags: an input with the add button inside it, and the tags as
 * tinted chips underneath, each with a cross to remove it. Same pattern as the
 * Highlights on a performance review. Enter or a comma adds the typed tag, and
 * whatever is typed when you leave the field is added too.
 */
export function TagInput({
  value,
  onChange,
  placeholder = "Add a tag…",
  suggestions,
  id,
  dataCy,
  chipClass = "bg-primary/12 text-primary-emphasis",
  inputClass,
  maxTags = 12,
  className,
}: TagInputProps) {
  const [draft, setDraft] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const add = (raw: string[]) => {
    const next = [...value];
    for (const piece of raw) {
      const tag = piece.trim();
      if (!tag || next.length >= maxTags) continue;
      if (next.some((t) => t.toLowerCase() === tag.toLowerCase())) continue;
      next.push(tag);
    }
    if (next.length !== value.length) onChange(next);
  };

  const commit = () => {
    if (!draft.trim()) return;
    add(draft.split(","));
    setDraft("");
  };

  const remove = (tag: string) => onChange(value.filter((t) => t !== tag));

  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative">
        <Input
          id={id}
          data-cy={dataCy}
          value={draft}
          placeholder={placeholder}
          autoComplete="off"
          maxLength={40}
          className={cn("pr-14", inputClass)}
          onChange={(e) => {
            const text = e.target.value;
            if (text.includes(",")) {
              // A comma finishes a tag: add the finished ones, keep what follows it.
              const parts = text.split(",");
              add(parts.slice(0, -1));
              setDraft(parts[parts.length - 1]);
            } else {
              setDraft(text);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Backspace" && !draft && value.length > 0) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={commit}
        />
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={commit}
          disabled={!draft.trim()}
          aria-label="Add tag"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg"
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>
      </div>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {value.map((tag) => (
            <li
              key={tag}
              className={cn(
                "inline-flex max-w-full items-center gap-1 rounded-full border border-transparent py-0.5 pr-1 pl-3 text-xs font-medium",
                chipClass,
              )}
            >
              <span className="wrap-break-word">{tag}</span>
              <button
                type="button"
                onClick={() => remove(tag)}
                className="flex size-6 items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                aria-label={`Remove ${tag}`}
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {suggestions && suggestions.length > 0 && (
        <div className="space-y-2">
          <button
            type="button"
            className="flex w-full items-center justify-between px-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            onClick={() => setShowSuggestions((s) => !s)}
            aria-expanded={showSuggestions}
          >
            {showSuggestions ? "Hide suggestions" : "Show suggestions"}
            {showSuggestions ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
          </button>
          {showSuggestions && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions
                .filter((s) => !value.some((t) => t.toLowerCase() === s.toLowerCase()))
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => add([s])}
                    className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                  >
                    + {s}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
