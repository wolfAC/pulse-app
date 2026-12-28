"use client";

import { Delete } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const PRESSED = [
  { opacity: 1, transform: "translateX(-10px)" },
  { opacity: 1, transform: "none", offset: 0.25 },
  { opacity: 0 },
];

interface PinPadProps {
  id: string;
  label: string;
  value: string;
  onChange: (pin: string) => void;
  length?: number;
  invalid?: boolean;
  describedBy?: string;
  dataCy?: string;
  className?: string;
}

/**
 * Number pad for a PIN, made for the cut screens (see app/globals.css). An invisible text field sits in the empty
 * corner, so a hardware keyboard, paste and screen readers work as well as the keys. It never opens the phone's own
 * keyboard. The digits are not shown here: the screen around it says how far the PIN is.
 */
export function PinPad({
  id,
  label,
  value,
  onChange,
  length = 6,
  invalid,
  describedBy,
  dataCy,
  className,
}: PinPadProps) {
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Not on a touch screen: Android leaves its keyboard open when the focus moves here straight from another field.
    if (!window.matchMedia("(pointer: coarse)").matches) field.current?.focus({ preventScroll: true });
    // Digits typed on a keyboard land in the field wherever the focus is.
    const refocus = (event: KeyboardEvent) => {
      if (!/^(\d|Backspace)$/.test(event.key)) return;
      if (event.target instanceof Element && event.target.matches("input, select, textarea")) return;
      field.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", refocus, true);
    return () => window.removeEventListener("keydown", refocus, true);
  }, []);

  const change = (next: string) => onChange(next.replace(/\D/g, "").slice(0, length));

  const key = (name: string, press: () => void, content: React.ReactNode) => (
    <button
      key={name}
      type="button"
      aria-label={name}
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) =>
        event.currentTarget.animate(PRESSED, { duration: 450, easing: "ease-out", pseudoElement: "::before" })
      }
      onClick={press}
      className="cut-key relative isolate grid place-items-center -outline-offset-4 focus-visible:outline-2 focus-visible:outline-current"
    >
      {content}
    </button>
  );

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "grid grid-cols-3 grid-rows-4 text-[max(24px,--spacing(36))] font-semibold tracking-[-0.03em] wide:text-[max(22px,--spacing(42))]",
        className,
      )}
    >
      {DIGITS.map((digit) => key(digit, () => change(value + digit), digit))}
      <span className="relative">
        <input
          ref={field}
          id={id}
          type="text"
          inputMode="none"
          autoComplete="off"
          maxLength={length}
          value={value}
          onChange={(event) => change(event.target.value)}
          aria-label={label}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          data-cy={dataCy}
          className="absolute inset-0 size-full opacity-0 [-webkit-text-security:disc]"
        />
      </span>
      {key("0", () => change(value + "0"), "0")}
      {key("Delete", () => change(value.slice(0, -1)), <Delete className="size-32 wide:size-36" aria-hidden="true" />)}
      <span role="status" className="sr-only">
        {value.length > 0 && `${value.length} of ${length} digits entered`}
      </span>
    </div>
  );
}
