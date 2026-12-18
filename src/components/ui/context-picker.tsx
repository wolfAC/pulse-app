"use client";

import { useEffect } from "react";
import { Briefcase, Home, type LucideIcon } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Context = "work" | "personal";

interface ContextPickerProps {
  value?: Context;
  onChange: (value: Context) => void;
  /**
   * The profile switcher is on Work or Personal: the form takes that context and the
   * toggle is locked. Tapping it explains why. Leave it out (profile "All") to let the user choose.
   */
  lockedTo?: Context;
  className?: string;
}

const OPTIONS: { value: Context; label: string; icon: LucideIcon; color: string }[] = [
  { value: "work", label: "Work", icon: Briefcase, color: "var(--work-primary)" },
  { value: "personal", label: "Personal", icon: Home, color: "var(--personal-primary)" },
];

/**
 * Work / Personal as one compact segmented toggle (same shape as the Priority
 * toggle on the goal form). The selected side takes the context colour.
 */
export function ContextPicker({ value: valueProp, onChange, lockedTo, className }: ContextPickerProps) {
  const value = lockedTo ?? valueProp;

  // Follow the profile: a locked picker always carries the profile's context into the form.
  useEffect(() => {
    if (lockedTo && valueProp !== lockedTo) onChange(lockedTo);
  }, [lockedTo, valueProp, onChange]);

  const handleClick = (option: Context) => {
    if (!lockedTo) return onChange(option);
    if (option === lockedTo) return;
    toast({
      title: `Context is set to ${lockedTo === "work" ? "Work" : "Personal"}`,
      description: "It follows your profile. Switch the profile to All to choose a different one.",
    });
  };

  return (
    <div
      role="group"
      aria-label="Context"
      data-locked={lockedTo ? "true" : undefined}
      className={cn("grid h-14.5 grid-cols-2 gap-1 rounded-xl bg-background p-1", className)}
    >
      {OPTIONS.map(({ value: option, label, icon: Icon, color }) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            aria-disabled={lockedTo ? true : undefined}
            onClick={() => handleClick(option)}
            className={cn(
              "flex h-full items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none",
              selected
                ? "font-semibold shadow-xs"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              lockedTo && "cursor-not-allowed",
              lockedTo && selected && "opacity-80",
              lockedTo && !selected && "opacity-50 hover:bg-transparent hover:text-muted-foreground",
            )}
            style={
              selected
                ? {
                    color,
                    backgroundColor: `color-mix(in oklch, ${color} 14%, transparent)`,
                  }
                : undefined
            }
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
