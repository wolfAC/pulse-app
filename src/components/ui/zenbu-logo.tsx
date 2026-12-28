import { useId } from "react";
import { cn } from "@/lib/utils";

// Brand geometry, "forward cut" z. Kept in sync with public/brand/*.svg,
// app/icon.svg and the PNG app icons.
// z glyph units: x 0–46, y 50–100 (x-height only, no ascender or descender).
const BODY = "M0 50H42V58.25L15 90H20V100H0V91.75L27 60H0Z";
const TAIL = "M20 90H46L36 100H20Z"; // forward-cut foot, carries the accent
// Rest of the wordmark (e, n, b, u); word units: x 0–261.5, y 22–101.
const E_BOWL = "M92 75A19.5 21 0 1 0 85.55 90.61";
const N = "M109.5 100V50M109.5 75A17 21 0 0 1 143.5 75V100";
const B_STEM = "M158 32L168 22V100H158Z";
const B_BOWL = "M163 75A21 21 0 1 1 163 75.04";
const U = "M222.5 50V75A17 21 0 0 0 256.5 75V50M256.5 50V100";
// Scales the z glyph up to fill a 100×100 box (no tile).
const ICON_TRANSFORM = "translate(10.9 -77.5) scale(1.7)";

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
      <path d={BODY} fill={ink} />
      <path d={TAIL} fill={accent} />
    </>
  );
}

interface ZenbuLogoProps {
  className?: string;
}

/**
 * App icon: the "z" glyph on a transparent background (no tile). The ink
 * follows the theme via --brand-glyph: navy in light mode, white in dark mode;
 * only the foot takes the primary colour.
 * Size it with `size-*`.
 */
export function ZenbuIcon({ className }: ZenbuLogoProps) {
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

/** Single-colour "z" (inherits `currentColor`), cropped to the glyph. */
export function ZenbuMark({ className }: ZenbuLogoProps) {
  return (
    <svg
      viewBox="0 50 46 50"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <Glyph ink="currentColor" accent="currentColor" />
    </svg>
  );
}

/**
 * The custom "zenbu" wordmark. Letters inherit `currentColor`; the z's foot
 * keeps the brand accent unless `mono` is set. `logoZ` draws the z in the app
 * icon's ink (--brand-glyph) so it doubles as the logo mark.
 * Size it by height (e.g. `h-5 w-auto`).
 */
export function ZenbuWordmark({
  className,
  mono = false,
  logoZ = false,
}: ZenbuLogoProps & { mono?: boolean; logoZ?: boolean }) {
  const id = useId();
  const accent = mono ? "currentColor" : `url(#${id}accent)`;
  const glyphInk = logoZ ? "var(--brand-glyph, currentColor)" : "currentColor";
  return (
    <svg
      viewBox="0 22 261.5 79"
      role="img"
      aria-label="Zenbu"
      className={cn("shrink-0", className)}
    >
      {!mono && (
        <defs>
          <AccentGradient id={`${id}accent`} />
        </defs>
      )}
      <Glyph ink={glyphInk} accent={accent} />
      <g fill="none" stroke="currentColor" strokeWidth="10">
        <path d={E_BOWL} />
        <path d={N} />
        <path d={B_BOWL} />
        <path d={U} />
      </g>
      <path d={B_STEM} fill="currentColor" />
      <rect x="53" y="71.5" width="44" height="8" fill="currentColor" />
    </svg>
  );
}
