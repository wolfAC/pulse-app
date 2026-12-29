import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DollarSign,
  Euro,
  IndianRupee,
  JapaneseYen,
  PoundSterling,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "./input";

const CURRENCY_LOCALE_MAP: Record<string, string> = {
  USD: "en-US",
  INR: "en-IN",
  EUR: "de-DE",
  AED: "en-AE",
  GBP: "en-GB",
  JPY: "ja-JP",
};

export const CURRENCY_ICONS: Record<string, LucideIcon> = {
  INR: IndianRupee,
  USD: DollarSign,
  EUR: Euro,
  GBP: PoundSterling,
  JPY: JapaneseYen,
};

/** Left padding that clears the currency symbol drawn inside an amount field. */
export const CURRENCY_FIELD_PADDING = "pl-10";

/**
 * The selected currency's symbol, drawn inside the left edge of an amount field
 * (an icon for the common ones, the symbol itself for the rest). Put it in a
 * `relative` wrapper next to an input that has `CURRENCY_FIELD_PADDING`.
 */
export function CurrencySymbol({ currency = "USD", locale }: { currency?: string; locale?: string }) {
  const Icon = CURRENCY_ICONS[currency];
  const symbol = useMemo(() => {
    try {
      return (
        new Intl.NumberFormat(locale || CURRENCY_LOCALE_MAP[currency] || "en-US", {
          style: "currency",
          currency,
          currencyDisplay: "narrowSymbol",
        })
          .formatToParts(0)
          .find((p) => p.type === "currency")?.value ?? currency
      );
    } catch {
      return currency;
    }
  }, [currency, locale]);

  return (
    <span
      aria-hidden="true"
      data-slot="currency-symbol"
      className="pointer-events-none absolute left-3.5 top-1/2 flex -translate-y-1/2 items-center text-muted-foreground"
    >
      {Icon ? <Icon className="size-4" /> : <span className="text-sm font-medium">{symbol}</span>}
    </span>
  );
}

interface CurrencyInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
> {
  value?: number;
  onValueChange?: (value: number) => void;
  currency?: string;
  locale?: string;
  /** Hide the built-in symbol (for a screen that draws its own). */
  hideSymbol?: boolean;
  /** Classes for the wrapper around the input (width in a flex row, for example). */
  containerClassName?: string;
}

/**
 * CurrencyInput component
 * Provides formatted numeric input with cursor preservation.
 */
export const CurrencyInput = React.memo(function CurrencyInput({
  value = 0,
  onValueChange,
  currency = "USD",
  locale,
  placeholder = "0.00",
  className = "",
  hideSymbol = false,
  containerClassName,
  ...props
}: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  /** How many digits stood to the right of the cursor, to put it back after formatting. */
  const digitsAfterCursorRef = useRef<number | null>(null);
  /** What was typed, as "1234.5": a trailing "." or "0" is lost once it is a number. */
  const [draft, setDraft] = useState<{ text: string } | null>(null);

  const activeLocale = locale || CURRENCY_LOCALE_MAP[currency] || "en-US";

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(activeLocale, {
        style: "decimal",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }),
    [activeLocale],
  );

  const decimalSeparator = useMemo(
    () => formatter.formatToParts(1.1).find((p) => p.type === "decimal")?.value ?? ".",
    [formatter],
  );

  const formatDraft = (text: string) => {
    const [whole, fraction] = text.split(".");
    const formattedWhole = formatter.format(Number(whole));
    return fraction === undefined ? formattedWhole : `${formattedWhole}${decimalSeparator}${fraction}`;
  };

  // The draft counts only while it still stands for the value; a value set from outside wins.
  const displayValue =
    draft && draft.text !== "" && Number(draft.text) === value
      ? formatDraft(draft.text)
      : value !== 0
        ? formatter.format(value)
        : "";

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const typed = e.target.value;
    const cursor = e.target.selectionStart ?? typed.length;
    let before = typed.slice(0, cursor);
    const after = typed.slice(cursor);

    // A "." just typed always means the decimal point, also where "." groups thousands (euros).
    if (typed.length === displayValue.length + 1 && before.endsWith(".")) {
      before = `${before.slice(0, -1)}${decimalSeparator}`;
    }

    const isKept = (char: string) => /\d/.test(char) || char === decimalSeparator;
    const kept = [...(before + after)].filter(isKept);
    const point = kept.indexOf(decimalSeparator);
    const digits = (chars: string[]) => chars.filter((char) => char !== decimalSeparator).join("");

    const fraction = point === -1 ? "" : digits(kept.slice(point + 1));
    const text =
      point === -1 ? digits(kept) : `${digits(kept.slice(0, point)) || "0"}.${fraction.slice(0, 2)}`;

    const cutOff = Math.max(0, fraction.length - 2);
    digitsAfterCursorRef.current = Math.max(0, [...after].filter(isKept).length - cutOff);

    setDraft({ text });
    onValueChange?.(Number(text));
  };

  // Runs after every render, but only does something right after typing.
  useEffect(() => {
    const input = inputRef.current;
    const digitsAfter = digitsAfterCursorRef.current;
    if (digitsAfter === null || !input) return;
    digitsAfterCursorRef.current = null;

    const isKept = (char: string) => /\d/.test(char) || char === decimalSeparator;
    let position = input.value.length;
    let seen = 0;
    while (position > 0 && seen < digitsAfter) {
      position--;
      if (isKept(input.value[position])) seen++;
    }
    // Stay left of a thousands separator, so backspace always removes a digit.
    while (digitsAfter > 0 && position > 0 && !isKept(input.value[position - 1])) position--;

    input.setSelectionRange(position, position);
  });

  const input = (
    <Input
      {...props}
      ref={inputRef}
      type="text"
      inputMode="decimal"
      className={cn(!hideSymbol && CURRENCY_FIELD_PADDING, className)}
      placeholder={placeholder}
      value={displayValue}
      onChange={handleInputChange}
    />
  );
  if (hideSymbol) return input;
  return (
    <div className={cn("relative w-full min-w-0", containerClassName)}>
      <CurrencySymbol currency={currency} locale={locale} />
      {input}
    </div>
  );
});
