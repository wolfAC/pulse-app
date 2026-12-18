import React, { useEffect, useRef, useMemo } from "react";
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

  const cursorPositionRef = useRef<{
    digitsBeforeCursor: number;
  } | null>(null);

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

  const displayValue = value !== 0 ? formatter.format(value) : "";

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const originalValue = input.value;

    const cursorPosition = input.selectionStart ?? 0;

    const digitsBeforeCursor = originalValue
      .slice(0, cursorPosition)
      .replace(/[^\d.]/g, "").length;

    let rawString = originalValue.replace(/[^\d.]/g, "");

    const dotIndex = rawString.indexOf(".");

    if (dotIndex !== -1) {
      const beforeDot = rawString.slice(0, dotIndex);

      const afterDot = rawString.slice(dotIndex + 1).replace(/\D/g, "");

      rawString = `${beforeDot}.${afterDot}`;
    }

    const numericValue = parseFloat(rawString) || 0;

    cursorPositionRef.current = {
      digitsBeforeCursor,
    };

    onValueChange?.(numericValue);
  };

  useEffect(() => {
    if (cursorPositionRef.current && inputRef.current) {
      const { digitsBeforeCursor } = cursorPositionRef.current;

      const currentVal = inputRef.current.value;

      let newPosition = 0;
      let digitCount = 0;

      while (
        newPosition < currentVal.length &&
        digitCount < digitsBeforeCursor
      ) {
        if (/[\d.]/.test(currentVal[newPosition])) {
          digitCount++;
        }

        newPosition++;
      }

      inputRef.current.setSelectionRange(newPosition, newPosition);

      cursorPositionRef.current = null;
    }
  }, [displayValue]);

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
