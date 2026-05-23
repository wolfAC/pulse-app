import React, { useEffect, useRef, useMemo } from 'react';
import { Input } from './input';

const CURRENCY_LOCALE_MAP = {
  USD: 'en-US',
  INR: 'en-IN',
  EUR: 'de-DE',
  AED: 'en-AE',
  GBP: 'en-GB',
  JPY: 'ja-JP',
};

/**
 * CurrencyInput component
 * Provides a formatted numeric input that preserves cursor position
 * and handles currency-specific thousand separators.
 */
export function CurrencyInput({
  value = 0,
  onChange,
  currency = 'USD',
  locale = undefined,
  placeholder = '0.00',
  className = '',
  ...props
}) {
  const inputRef = useRef(null);
  const cursorPositionRef = useRef(null);

  const activeLocale = locale || CURRENCY_LOCALE_MAP[currency] || 'en-US';

  const formatter = useMemo(() => new Intl.NumberFormat(activeLocale, {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }), [activeLocale]);

  const displayValue = value !== 0 ? formatter.format(value) : '';

  const handleInputChange = (e) => {
    const input = e.target;
    const originalValue = input.value;
    const cursorPosition = input.selectionStart;

    const digitsBeforeCursor = originalValue.slice(0, cursorPosition)
      .replace(/[^\d.]/g, '')
      .length;

    let rawString = originalValue.replace(/[^\d.]/g, '');
    const dotIndex = rawString.indexOf('.');
    if (dotIndex !== -1) {
      const beforeDot = rawString.slice(0, dotIndex);
      const afterDot = rawString.slice(dotIndex + 1).replace(/\D/g, '');
      rawString = `${beforeDot}.${afterDot}`;
    }

    const numericValue = parseFloat(rawString) || 0;

    cursorPositionRef.current = {
      digitsBeforeCursor,
    };

    if (onChange) {
      onChange(numericValue);
    }
  };

  useEffect(() => {
    if (cursorPositionRef.current && inputRef.current) {
      const { digitsBeforeCursor } = cursorPositionRef.current;
      const currentVal = inputRef.current.value;

      let newPosition = 0;
      let digitCount = 0;

      while (newPosition < currentVal.length && digitCount < digitsBeforeCursor) {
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
}
