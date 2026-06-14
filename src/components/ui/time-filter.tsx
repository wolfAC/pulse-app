"use client";

import { Clock, ChevronDown } from "lucide-react";
import { useRef } from "react";

function formatTime(value: string): string {
  if (!value) return "Set time";
  const [h, m] = value.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, "0")} ${period}`;
}

interface TimeFilterProps {
  value: string;
  onChange: (value: string) => void;
}

export function TimeFilter({ value, onChange }: TimeFilterProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="relative inline-flex items-center w-full">
      <Clock className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground z-10" />
      <button
        type="button"
        onClick={() => inputRef.current?.showPicker()}
        className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-7 text-xs text-foreground text-left outline-none"
      >
        {formatTime(value)}
      </button>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground z-10" />
      <input
        ref={inputRef}
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 opacity-0 pointer-events-none"
        tabIndex={-1}
      />
    </div>
  );
}
