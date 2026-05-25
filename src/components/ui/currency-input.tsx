import React, { useEffect, useRef, useMemo } from "react";
import { Input } from "./input";

const CURRENCY_LOCALE_MAP: Record<string, string> = {
  USD: "en-US",
  INR: "en-IN",
  EUR: "de-DE",
  AED: "en-AE",
  GBP: "en-GB",
  JPY: "ja-JP",
};

interface CurrencyInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
> {
  value?: number;
  onValueChange?: (value: number) => void;
  currency?: string;
  locale?: string;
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

  return (
    <Input
      {...props}
      ref={inputRef}
      type="text"
      inputMode="decimal"
      className={className}
      placeholder={placeholder}
      value={displayValue}
      onChange={handleInputChange}
      data-cy="currency-input"
    />
  );
});
