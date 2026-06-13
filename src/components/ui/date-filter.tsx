"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { useRef } from "react";

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface DateFilterProps {
  value: string;
  onChange: (value: string) => void;
  variant?: "full" | "month";
}

function formatDisplay(value: string, variant: "full" | "month"): string {
  if (!value) return "Select date";
  if (variant === "month") {
    const [y, m] = value.split("-").map(Number);
    return `${MONTHS_LONG[m - 1]} ${y}`;
  }
  const [y, m, d] = value.split("-").map(Number);
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

export function DateFilter({
  value,
  onChange,
  variant = "full",
}: DateFilterProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="relative inline-flex items-center">
      <CalendarDays className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground z-10" />
      <button
        type="button"
        onClick={() => inputRef.current?.showPicker()}
        className="h-9 w-36 rounded-md border border-input bg-background pl-8 pr-7 text-xs text-foreground text-left outline-none"
      >
        {formatDisplay(value, variant)}
      </button>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground z-10" />
      <input
        ref={inputRef}
        type={variant === "month" ? "month" : "date"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 opacity-0 pointer-events-none"
        tabIndex={-1}
      />
    </div>
  );
}
