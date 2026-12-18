"use client";

import { useEffect, useRef, useState } from "react";
import { Briefcase, Home, Layers, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActiveContext } from "@/lib/prefs/types";

export interface ContextOption {
  value: ActiveContext;
  label: string;
  hint: string;
  icon: React.ElementType;
}

// Listed alphabetically by label.
export const CONTEXT_OPTIONS: ContextOption[] = [
  { value: "all", label: "All", hint: "Show everything", icon: Layers },
  { value: "personal", label: "Personal", hint: "Health, life", icon: Home },
  { value: "work", label: "Work", hint: "Career & pro", icon: Briefcase },
];

interface ContextSwitcherProps {
  activeContext: ActiveContext;
  onContextChange: (ctx: ActiveContext) => void;
  className?: string;
}

/**
 * The sidebar's profile switch. Its trigger is a pill in the header that always names the
 * selected context (All / Work / Personal). One click opens the menu; the chevron signals that
 * the pill is interactive.
 */
export function ContextSwitcher({
  activeContext,
  onContextChange,
  className,
}: ContextSwitcherProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const closeMenu = (returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  const handleSelect = (ctx: ActiveContext) => {
    onContextChange(ctx);
    closeMenu(true);
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closeMenu(true);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const items = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const step = e.key === "ArrowDown" ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    }
  };

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [open]);

  // Land on the active option when the menu opens so keyboard and screen reader users start
  // somewhere meaningful.
  useEffect(() => {
    if (!open) return;
    const activeIndex = CONTEXT_OPTIONS.findIndex((o) => o.value === activeContext);
    (itemRefs.current[activeIndex] ?? itemRefs.current[0])?.focus();
  }, [open, activeContext]);

  const activeOption = CONTEXT_OPTIONS.find((o) => o.value === activeContext);
  const ActiveIcon = activeOption?.icon;

  return (
    <div ref={menuRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        data-cy="context-switch-trigger"
        aria-label="Switch context"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "pressable flex h-8 w-28 items-center gap-1 rounded-full text-xs leading-none font-medium transition-colors select-none",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          "bg-primary/10 px-2.5 tracking-wide text-primary ring-1 ring-inset ring-primary/20 hover:bg-primary/15",
          open && "bg-sidebar-accent text-sidebar-accent-foreground",
        )}
      >
        {ActiveIcon && <ActiveIcon aria-hidden="true" className="size-3 shrink-0" />}
        <span data-cy="sidebar-context-pill" className="flex-1 whitespace-nowrap text-left">
          {activeOption?.label}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn("size-3 shrink-0 opacity-70 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Switch context"
          onKeyDown={handleMenuKeyDown}
          className={cn(
            "absolute left-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-border glass-menu shadow-xl",
            "animate-in fade-in-0 zoom-in-95 slide-in-from-top-1",
          )}
        >
          {CONTEXT_OPTIONS.map((opt, i) => {
            const Icon = opt.icon;
            const isActive = opt.value === activeContext;
            return (
              <button
                key={opt.value}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                onClick={() => handleSelect(opt.value)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:bg-sidebar-accent focus-visible:outline-none",
                  i > 0 && "border-t border-border",
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-none">{opt.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{opt.hint}</p>
                </div>
                {isActive && <Check aria-hidden="true" className="size-3.5 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
