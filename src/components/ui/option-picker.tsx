"use client";

import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { PickerHeader } from "@/components/ui/date-filter";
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
          "flex h-13.5 w-full cursor-pointer items-center gap-2 bg-tint px-4 text-left text-[1.0625rem] font-medium outline-none transition-shadow focus-visible:shadow-[inset_0_-3px_0_var(--ring)]",
          className,
        )}
      >
        {SelectedIcon && <SelectedIcon className="size-4.5 shrink-0" aria-hidden="true" />}
        <span className={cn("flex-1 truncate", !selected && "font-normal text-muted-foreground")}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown className="size-4.5 shrink-0" aria-hidden="true" />
      </button>

      <ResponsiveDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
        }}
      >
        <ResponsiveDialogContent>
          <PickerHeader title={title} description={description} />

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
              className="mx-5 w-auto shrink-0"
              autoComplete="off"
            />

          <div
            role="listbox"
            aria-label={title}
            className="no-scrollbar mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6"
          >
            {visible.length === 0 && (
              <p className="py-8 text-muted-foreground">No matches.</p>
            )}
            {groups.map((group) => {
              const items = visible.filter((o) => o.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group} role="group" aria-label={group}>
                  {/* With a single group the heading only repeats the title, so leave it out */}
                  {groups.length > 1 && (
                    <p className="pt-5 pb-1 text-[0.9375rem] font-medium text-muted-foreground">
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
                          "flex min-h-13.5 w-full cursor-pointer items-center gap-3.5 border-b border-border text-left text-[1.0625rem] font-semibold outline-none focus-visible:shadow-[inset_0_-3px_0_var(--ring)]",
                          isSelected && "text-primary-emphasis",
                        )}
                      >
                        <Icon className="size-5 shrink-0" aria-hidden="true" />
                        <span className="flex-1">{o.label}</span>
                        {isSelected && <Check className="size-5" aria-hidden="true" />}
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
