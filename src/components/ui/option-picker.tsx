"use client";

import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { PICKER_CONTENT_CLASS, PickerHeader } from "@/components/ui/date-filter";
import { Input } from "@/components/ui/input";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@/components/ui/responsive-dialog";
import { usePickerRoute } from "@/hooks/use-picker-route";
import { cn } from "@/lib/utils";

export interface PickerOption<T extends string> {
  value: T;
  label: string;
  icon: LucideIcon;
  /** Heading the option is listed under. */
  group: string;
}

interface OptionPickerProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly PickerOption<T>[];
  /** Order of the group headings. */
  groups: readonly string[];
  title: string;
  description: string;
  searchPlaceholder?: string;
  /** Shown in the trigger while nothing is selected. */
  placeholder?: string;
  id?: string;
  dataCy?: string;
  className?: string;
}

/**
 * A select with icons, groups and search, for choices too long for a plain
 * dropdown. Opens like the date pickers: a dialog on desktop, a bottom sheet
 * on phones. The trigger takes the same look (and `select-trigger` slot) as a
 * `Select`, so it matches the other fields on the form.
 */
export function OptionPicker<T extends string>({
  value,
  onChange,
  options,
  groups,
  title,
  description,
  searchPlaceholder = "Search…",
  placeholder = "Select…",
  id,
  dataCy,
  className,
}: OptionPickerProps<T>) {
  const [open, setOpen] = usePickerRoute(id ?? dataCy);
  const [query, setQuery] = useState("");
  const selected = options.find((o) => o.value === value);
  const SelectedIcon = selected?.icon;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter((o) => !q || o.label.toLowerCase().includes(q));
  }, [options, query]);

  const choose = (next: T) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        id={id}
        data-cy={dataCy}
        data-slot="select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
        className={cn(
          "flex h-14.5 w-full items-center gap-2 rounded-xl border border-input bg-card px-3 text-left text-base font-medium text-foreground outline-none transition-colors md:text-sm dark:bg-foreground/4 dark:hover:bg-foreground/7 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
      >
        {SelectedIcon && <SelectedIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
        <span className={cn("flex-1 truncate", !selected && "font-normal text-muted-foreground")}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      <ResponsiveDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
        }}
      >
        <ResponsiveDialogContent className={cn("sm:max-w-sm", PICKER_CONTENT_CLASS)}>
          <PickerHeader title={title} description={description} />

          <div className="relative mt-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && visible[0]) {
                  e.preventDefault();
                  choose(visible[0].value);
                }
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-11 pl-9"
              autoComplete="off"
            />
          </div>

          <div
            role="listbox"
            aria-label={title}
            // -mx-1/px-1 keep the rows' focus rings from being clipped by the scroll area
            className="-mx-1 mt-4 max-h-[min(50dvh,24rem)] space-y-4 overflow-y-auto overscroll-contain px-1 pb-1"
          >
            {visible.length === 0 && (
              <p className="px-1 py-6 text-center text-sm text-muted-foreground">No matches.</p>
            )}
            {groups.map((group) => {
              const items = visible.filter((o) => o.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group} role="group" aria-label={group} className="space-y-1">
                  {/* With a single group the heading only repeats the title, so leave it out */}
                  {groups.length > 1 && (
                    <p className="px-2.5 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {group}
                    </p>
                  )}
                  {items.map((o) => {
                    const isSelected = o.value === value;
                    const Icon = o.icon;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => choose(o.value)}
                        className={cn(
                          "flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                          isSelected
                            ? "bg-primary/12 font-semibold text-primary-emphasis"
                            : "hover:bg-foreground/5",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-lg",
                            isSelected ? "bg-primary/12" : "bg-foreground/6 text-muted-foreground",
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="flex-1">{o.label}</span>
                        {isSelected && <Check className="size-4" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
