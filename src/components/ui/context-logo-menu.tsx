"use client";

import { useEffect, useRef, useState } from "react";
import { Briefcase, Home, Layers, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActiveContext } from "@/store/slices/app";

interface ContextOption {
  value: ActiveContext;
  label: string;
  hint: string;
  icon: React.ElementType;
  color: string;
  ring: string;
}

const CONTEXT_OPTIONS: ContextOption[] = [
  {
    value: "work",
    label: "Work",
    hint: "Career & pro",
    icon: Briefcase,
    color: "text-indigo-500",
    ring: "ring-indigo-500",
  },
  {
    value: "all",
    label: "All",
    hint: "Show everything",
    icon: Layers,
    color: "text-foreground",
    ring: "ring-primary",
  },
  {
    value: "personal",
    label: "Personal",
    hint: "Health, life",
    icon: Home,
    color: "text-emerald-500",
    ring: "ring-emerald-500",
  },
];

interface ContextLogoMenuProps {
  activeContext: ActiveContext;
  onContextChange: (ctx: ActiveContext) => void;
  className?: string;
}

export function ContextLogoMenu({
  activeContext,
  onContextChange,
  className,
}: ContextLogoMenuProps) {
  const [open, setOpen] = useState(false);
  const [holding, setHolding] = useState(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeOption = CONTEXT_OPTIONS.find((o) => o.value === activeContext);

  const logoRingClass = "ring-primary";
  const logoBgClass = "bg-primary";

  // Shared "open" action — reused by both the 500ms hold gesture and the
  // keyboard (Enter/Space) path so there is a single source of truth for
  // what "the hold completed" means.
  const openMenu = () => {
    setOpen(true);
    setHolding(false);
  };

  const startHold = () => {
    setHolding(true);
    holdTimerRef.current = setTimeout(openMenu, 500);
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHolding(false);
  };

  const closeMenu = () => {
    setOpen(false);
  };

  const handleSelect = (ctx: ActiveContext) => {
    onContextChange(ctx);
    closeMenu();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    // Keyboard users have no equivalent of "holding" a button, so treat a
    // single Enter/Space press as the completed gesture and open directly.
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      openMenu();
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closeMenu();
      triggerRef.current?.focus();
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

  // Move focus into the menu when it opens — land on the currently active
  // option (falling back to the first item) so screen reader / keyboard
  // users land somewhere meaningful instead of losing focus entirely.
  useEffect(() => {
    if (!open) return;
    const activeIndex = CONTEXT_OPTIONS.findIndex(
      (o) => o.value === activeContext,
    );
    const target = itemRefs.current[activeIndex] ?? itemRefs.current[0];
    target?.focus();
  }, [open, activeContext]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  const BadgeIcon = activeOption?.icon;

  return (
    <div ref={menuRef} className={cn("relative", className)}>
      {/* Logo button */}
      <button
        ref={triggerRef}
        type="button"
        aria-label="Hold to switch context"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "relative flex size-8 items-center justify-center rounded-lg text-primary-foreground transition-all select-none",
          logoBgClass,
          holding && "scale-95",
          open &&
            cn("ring-2 ring-offset-2 ring-offset-background", logoRingClass),
        )}
        onMouseDown={startHold}
        onMouseUp={cancelHold}
        onMouseLeave={cancelHold}
        onTouchStart={(e) => {
          e.preventDefault();
          startHold();
        }}
        onTouchEnd={cancelHold}
        onTouchCancel={cancelHold}
        onKeyDown={handleTriggerKeyDown}
      >
        {/* Hold progress border ring — starts top-center, traces clockwise */}
        {holding && (
          <svg
            className="absolute -inset-1 pointer-events-none"
            style={{ width: "calc(100% + 8px)", height: "calc(100% + 8px)" }}
            viewBox="0 0 40 40"
          >
            {/* Track */}
            <path
              d="M 20,2 H 29 A 9,9 0 0,1 38,11 V 29 A 9,9 0 0,1 29,38 H 11 A 9,9 0 0,1 2,29 V 11 A 9,9 0 0,1 11,2 H 20"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Animated fill */}
            <path
              d="M 20,2 H 29 A 9,9 0 0,1 38,11 V 29 A 9,9 0 0,1 29,38 H 11 A 9,9 0 0,1 2,29 V 11 A 9,9 0 0,1 11,2 H 20"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.9"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="128.55"
              strokeDashoffset="128.55"
              className="animate-hold-ring"
            />
          </svg>
        )}

        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4 relative z-10"
        >
          <path d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>

        {/* Context badge */}
        {activeContext !== "all" && BadgeIcon && (
          <span className="absolute -top-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <BadgeIcon size={8} />
          </span>
        )}
      </button>

      {/* Floating menu */}
      {open && (
        <div
          role="menu"
          aria-label="Switch context"
          onKeyDown={handleMenuKeyDown}
          className={cn(
            "absolute z-50 mt-2 w-52 overflow-hidden rounded-xl border border-border bg-popover shadow-xl",
            "animate-in fade-in-0 zoom-in-95 slide-in-from-top-1",
          )}
          style={{ left: 0, top: "100%" }}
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
                role="menuitem"
                onClick={() => handleSelect(opt.value)}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  i > 0 && "border-t border-border",
                )}
              >
                <Icon className={cn("size-4 shrink-0")} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-none">
                    {opt.label}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {opt.hint}
                  </p>
                </div>
                {isActive && (
                  <Check className="size-3.5 text-primary shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
