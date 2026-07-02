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

  const activeOption = CONTEXT_OPTIONS.find((o) => o.value === activeContext);

  const logoRingClass = "ring-primary";
  const logoBgClass = "bg-primary";

  const startHold = () => {
    setHolding(true);
    holdTimerRef.current = setTimeout(() => {
      setOpen(true);
      setHolding(false);
    }, 500);
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHolding(false);
  };

  const handleSelect = (ctx: ActiveContext) => {
    onContextChange(ctx);
    setOpen(false);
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
        type="button"
        aria-label="Hold to switch context"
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
                type="button"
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
