"use client";

import { Briefcase, Home } from "lucide-react";
import { cn } from "@/lib/utils";

interface ContextPickerProps {
  value?: "work" | "personal";
  onChange: (value: "work" | "personal") => void;
  className?: string;
}

export function ContextPicker({
  value,
  onChange,
  className,
}: ContextPickerProps) {
  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      <button
        type="button"
        onClick={() => onChange("work")}
        className={cn(
          "flex items-center gap-2 rounded-lg border border-border p-3 text-left text-sm transition-all hover:bg-transparent",
        )}
        style={
          value === "work"
            ? {
                color: "var(--work-primary)",
                backgroundColor:
                  "color-mix(in oklch, var(--work-primary) 10%, transparent)",
              }
            : {}
        }
      >
        <Briefcase className="size-4 shrink-0" />
        <div>
          <p className="font-medium text-xs">Work</p>
          <p className="text-[10px] text-muted-foreground">Career & pro</p>
        </div>
      </button>
      <button
        type="button"
        onClick={() => onChange("personal")}
        className={cn(
          "flex items-center gap-2 rounded-lg border border-border p-3 text-left text-sm transition-all hover:bg-transparent",
        )}
        style={
          value === "personal"
            ? {
                color: "var(--personal-primary)",
                backgroundColor:
                  "color-mix(in oklch, var(--personal-primary) 10%, transparent)",
              }
            : {}
        }
      >
        <Home className="size-4 shrink-0" />
        <div>
          <p className="font-medium text-xs">Personal</p>
          <p className="text-[10px] text-muted-foreground">Health, life</p>
        </div>
      </button>
    </div>
  );
}
