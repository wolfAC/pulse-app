"use client";

import { RadioGroup } from "radix-ui";

import { Glider } from "@/components/ui/glider";
import { cn } from "@/lib/utils";

interface SegmentsProps<T extends string> {
  value: T | undefined;
  onValueChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  /** Spoken name of the choice. */
  label: string;
  dataCy?: string;
  disabled?: boolean;
  className?: string;
}

/** A choice of two to four, all in sight. The picked one leans like the cut, but stays straight at the ends of the bar. */
export function Segments<T extends string>({ value, onValueChange, options, label, dataCy, disabled, className }: SegmentsProps<T>) {
  return (
    <RadioGroup.Root
      value={value ?? null}
      onValueChange={(v) => onValueChange(v as T)}
      disabled={disabled}
      aria-label={label}
      orientation="horizontal"
      data-cy={dataCy}
      className={cn("relative isolate flex h-12 w-full bg-tint", className)}
    >
      {options.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          data-cy={dataCy && `${dataCy}-${o.value}`}
          className="min-w-0 flex-1 cursor-pointer truncate px-2 text-[0.9375rem] max-[22.5rem]:px-1.5 max-[22.5rem]:text-[0.8125rem] font-semibold text-muted-foreground outline-none transition-colors duration-200 focus-visible:underline disabled:opacity-50 data-[state=checked]:slant-both data-[state=checked]:first:[--cut:.625rem] data-[state=checked]:first:slant data-[state=checked]:last-of-type:slant-start data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
        >
          {o.label}
        </RadioGroup.Item>
      ))}
      <Glider value={value} className="bg-primary" />
    </RadioGroup.Root>
  );
}
