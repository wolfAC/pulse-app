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
  disabled?: boolean;
  dataCy?: string;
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
  disabled = false,
  dataCy,
}: DateFilterProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="relative w-full">
      <button
        type="button"
        onClick={() => !disabled && inputRef.current?.showPicker()}
        disabled={disabled}
        className="h-9 w-full flex items-center gap-2 rounded-md border border-input bg-background px-3 text-xs text-foreground text-left outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        <CalendarDays className="size-3.5 text-muted-foreground shrink-0" />
        <span className="flex-1">{formatDisplay(value, variant)}</span>
        <ChevronDown className="size-3.5 text-muted-foreground shrink-0" />
      </button>
      <input
        ref={inputRef}
        type={variant === "month" ? "month" : "date"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 opacity-0 pointer-events-none"
        tabIndex={-1}
        disabled={disabled}
        data-cy={dataCy}
      />
    </div>
  );
}
