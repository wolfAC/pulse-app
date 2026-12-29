"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";

import { hexToHsv, hsvToHex, type Hsv } from "@/lib/prefs/colour";
import { cn } from "@/lib/utils";
import { Input } from "./input";
import { Slider } from "./slider";

interface ColourPickerProps {
  /** "#rrggbb". Give the picker a new `key` to show another colour. */
  value: string;
  /** While choosing. */
  onChange: (hex: string) => void;
  /** When a choice is made: the finger is lifted, or a whole code is typed. */
  onCommit: (hex: string) => void;
  className?: string;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Any colour: a field for how strong and how bright, a bar for the hue, and the code itself. */
export function ColourPicker({ value, onChange, onCommit, className }: ColourPickerProps) {
  // The hue is kept here: a grey or black has none of its own, and the bar would jump to red.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [code, setCode] = useState(value.slice(1));

  const show = (next: Hsv) => {
    const hex = hsvToHex(next);
    setHsv(next);
    setCode(hex.slice(1));
    onChange(hex);
    return hex;
  };
  const at = (e: PointerEvent<HTMLDivElement>): Hsv => {
    const box = e.currentTarget.getBoundingClientRect();
    return { h: hsv.h, s: clamp((e.clientX - box.left) / box.width), v: clamp(1 - (e.clientY - box.top) / box.height) };
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key];
    if (!step) return;
    e.preventDefault();
    onCommit(show({ h: hsv.h, s: clamp(hsv.s + step[0]), v: clamp(hsv.v + step[1]) }));
  };
  const onCode = (text: string) => {
    const next = text.replace(/[^0-9a-f]/gi, "").slice(0, 6).toLowerCase();
    setCode(next);
    if (next.length < 6) return;
    setHsv(hexToHsv(`#${next}`));
    onChange(`#${next}`);
    onCommit(`#${next}`);
  };

  return (
    <div className={cn("space-y-5", className)} data-swipe-lock data-vaul-no-drag>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Shade"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.v * 100)}
        aria-valuetext={`#${code}`}
        data-cy="colour-shade"
        className="relative h-44 cursor-crosshair touch-none outline-offset-2 outline-foreground focus-visible:outline-2"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          show(at(e));
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && show(at(e))}
        onPointerUp={(e) => onCommit(show(at(e)))}
        onKeyDown={onKeyDown}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-7 -translate-1/2 border-3 border-white shadow-[0_0_0_1.5px_#000]"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hsvToHex(hsv) }}
        />
      </div>
      <Slider
        aria-label="Colour"
        data-cy="colour-hue"
        min={0}
        max={359}
        value={[hsv.h]}
        onValueChange={([h]) => show({ ...hsv, h })}
        onValueCommit={([h]) => onCommit(show({ ...hsv, h }))}
        className="**:data-[slot=slider-range]:bg-transparent **:data-[slot=slider-track]:bg-[linear-gradient(to_right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)]"
      />
      <label className="flex items-center gap-3 font-semibold">
        Code
        <span className="flex flex-1 items-center bg-tint pl-4 font-medium text-muted-foreground transition-colors focus-within:bg-(--tint-focus)">
          #
          <Input value={code} onChange={(e) => onCode(e.target.value)} onFocus={(e) => e.target.select()} className="bg-transparent pl-1 uppercase focus-visible:bg-transparent" autoCapitalize="off" autoComplete="off" spellCheck={false} data-cy="colour-code" />
        </span>
      </label>
    </div>
  );
}
