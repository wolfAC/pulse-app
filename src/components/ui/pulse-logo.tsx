import { useId } from "react";
import { cn } from "@/lib/utils";

// Brand geometry, "forward cut" p. Kept in sync with public/brand/*.svg,
// app/icon.svg and the PNG app icons.
// p glyph units: x 0–52, y 49–126 (x-height 50–100, descender to 126).
const STEM = "M0 50H10V100H0Z";
const TAIL = "M0 100H10V116L0 126Z"; // forward-cut descender, carries the accent
const BOWL = "M5 75A21 21 0 1 1 5 75.04";
// Rest of the wordmark (u, l, s, e); word units: x 0–221, y 22–126.
const U = "M65 50V75A17 21 0 0 0 99 75V50M99 50V100";
const L = "M113.5 32L123.5 22V100H113.5Z";
const S =
  "M161 60.5C158.5 56 153.5 54 148.5 54C141 54 136 57.5 136 63.5C136 69.5 141.5 72.5 148.5 75" +
  "C155.5 77.5 161.5 80.5 161.5 86.5C161.5 92.5 156 96 148.5 96C143.5 96 138 94 135 89.5";
const E_BOWL = "M216 75A19.5 21 0 1 0 209.55 90.61";
// Scales the p glyph up to fill a 100×100 box (5-unit margin, no tile).
const ICON_TRANSFORM = "translate(19.6 -52.3) scale(1.169)";

// The tail accent follows the chosen primary colour, shifting toward violet like the
// original #3B6BFF → #7A4DFF brand gradient. Fallbacks keep that gradient.
function AccentGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#3B6BFF" style={{ stopColor: "var(--primary, #3B6BFF)" }} />
      <stop
        offset="1"
        stopColor="#7A4DFF"
        style={{ stopColor: "oklch(from var(--primary, #3B6BFF) l c calc(h + 30))" }}
      />
    </linearGradient>
  );
}

function Glyph({ ink, accent }: { ink: string; accent: string }) {
  return (
    <>
      <path d={STEM} fill={ink} />
      <path d={TAIL} fill={accent} />
      <path d={BOWL} fill="none" stroke={ink} strokeWidth="10" />
    </>
  );
}

interface PulseLogoProps {
  className?: string;
}

/**
 * App icon: the "p" glyph on a transparent background (no tile). The ink
 * follows the theme via --brand-glyph: navy in light mode, white in dark mode;
 * only the tail takes the primary colour.
 * Size it with `size-*`.
 */
export function PulseIcon({ className }: PulseLogoProps) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <AccentGradient id={`${id}accent`} />
      </defs>
      <g transform={ICON_TRANSFORM}>
        <Glyph ink="var(--brand-glyph, #0b1736)" accent={`url(#${id}accent)`} />
      </g>
    </svg>
  );
}

/** Single-colour "p" (inherits `currentColor`), cropped to the glyph. */
export function PulseMark({ className }: PulseLogoProps) {
  return (
    <svg
      viewBox="0 49 52 77"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <Glyph ink="currentColor" accent="currentColor" />
    </svg>
  );
}

/**
 * The custom "pulse" wordmark. Letters inherit `currentColor`; the p's tail
 * keeps the brand accent unless `mono` is set. `logoP` draws the p in the app
 * icon's ink (--brand-glyph) so it doubles as the logo mark.
 * Size it by height (e.g. `h-5 w-auto`).
 */
export function PulseWordmark({
  className,
  mono = false,
  logoP = false,
}: PulseLogoProps & { mono?: boolean; logoP?: boolean }) {
  const id = useId();
  const accent = mono ? "currentColor" : `url(#${id}accent)`;
  const glyphInk = logoP ? "var(--brand-glyph, currentColor)" : "currentColor";
  return (
    <svg
      viewBox="0 22 221 104"
      role="img"
      aria-label="Pulse"
      className={cn("shrink-0", className)}
    >
      {!mono && (
        <defs>
          <AccentGradient id={`${id}accent`} />
        </defs>
      )}
      <Glyph ink={glyphInk} accent={accent} />
      <g fill="none" stroke="currentColor" strokeWidth="10">
        <path d={U} />
        <path d={S} />
        <path d={E_BOWL} />
      </g>
      <path d={L} fill="currentColor" />
      <rect x="177" y="71.5" width="43.8" height="8" fill="currentColor" />
    </svg>
  );
}
