import { cn } from "@/lib/utils";

// Brand geometry, "Whole": a circle cut in two by a Z. Kept in sync with
// public/brand/*.svg, app/icon.svg, app/opengraph-image.tsx, the Android
// vectors and the PNG app icons.
// Mark units: 120×120 box, circle of radius 43 centred on 60,60.
export const LOGO_UPPER = "M21.55 40.75H91.24L53.24 70.75H101.63A43 43 0 0 0 21.55 40.75Z";
export const LOGO_LOWER = "M98.45 79.25H28.76L66.76 49.25H18.37A43 43 0 0 0 98.45 79.25Z";
// "zenbu" in Geist Bold, outlined. Baseline at y 0.
export const LOGO_WORD =
  "M55.4 0L5.2 0L5.2-12.3L35.9-44.1L6.5-44.1L6.5-55.7L54.6-55.7L54.6-43.5L23.4-11.7L55.4-11.7L55.4 0ZM85.8 1.3Q77.3 1.3 71-2.3Q64.7-5.9 61.2-12.5Q57.7-19 57.7-27.9Q57.7-36.7 61.2-43.2Q64.7-49.7 70.9-53.4Q77.2-57 85.7-57Q94-57 100.2-53.4Q106.3-49.7 109.7-43Q113-36.2 113-26.8L113-23.7L73.8-23.7Q74.2-17.1 77.4-13.8Q80.7-10.6 86.1-10.6Q90.1-10.6 92.7-12.3Q95.4-13.9 96.5-17.4L112.2-16.4Q110-8.1 103-3.4Q95.9 1.3 85.8 1.3ZM73.8-33.3L97-33.3Q96.7-39.4 93.7-42.4Q90.6-45.5 85.7-45.5Q80.8-45.5 77.6-42.3Q74.5-39.1 73.8-33.3ZM134.6 0L119 0L119-55.7L133-55.7L133.6-39.4L131.7-39.9Q132.5-46.2 135-49.9Q137.6-53.7 141.4-55.3Q145.3-57 149.9-57Q155.9-57 160.1-54.4Q164.3-51.8 166.6-47.1Q168.8-42.3 168.8-35.9L168.8 0L153.2 0L153.2-30.7Q153.2-35.1 152.5-38.3Q151.7-41.4 149.9-43Q148-44.6 144.7-44.6Q139.8-44.6 137.2-41Q134.6-37.4 134.6-30.7L134.6 0ZM210.3 1.3Q204.5 1.3 200.2-1.3Q195.8-3.7 193.4-8.2L193.1 0L178.3 0L178.3-73.8L193.9-73.8L193.9-47.8Q196-51.7 200.3-54.3Q204.6-57 210.3-57Q217.4-57 222.6-53.4Q227.8-49.8 230.6-43.3Q233.5-36.7 233.5-27.9Q233.5-19 230.6-12.5Q227.8-5.9 222.6-2.3Q217.4 1.3 210.3 1.3ZM205.9-10.7Q211.1-10.7 214.3-15.2Q217.5-19.8 217.5-27.9Q217.5-36 214.3-40.5Q211.2-45 206-45Q202.2-45 199.4-43Q196.7-41 195.3-37.1Q193.9-33.3 193.9-27.9Q193.9-22.6 195.3-18.7Q196.7-14.9 199.4-12.8Q202.2-10.7 205.9-10.7ZM257.8 1.3Q249.2 1.3 244.3-4.3Q239.5-9.9 239.5-19.9L239.5-55.7L255.1-55.7L255.1-23.5Q255.1-17.1 257.1-14.1Q259.1-11.1 263.3-11.1Q268.1-11.1 270.8-14.4Q273.4-17.7 273.4-24.2L273.4-55.7L289-55.7L289 0L274.8 0L274.4-16L276.3-15.6Q275.1-7.3 270.4-3Q265.7 1.3 257.8 1.3Z";
export const LOGO_WORD_VIEWBOX = "5 -74 284.5 75.5";

// Both colours come from app/globals.css: the upper half follows the theme and the
// lower half follows the chosen primary colour. Surfaces with their own background
// override the two variables.
function Halves({ mono = false }: { mono?: boolean }) {
  return (
    <>
      <path d={LOGO_UPPER} fill={mono ? "currentColor" : "var(--brand-glyph, #0b1736)"} />
      <path d={LOGO_LOWER} fill={mono ? "currentColor" : "var(--brand-accent, #5468ff)"} />
    </>
  );
}

interface ZenbuLogoProps {
  className?: string;
}

/** App icon: the mark on a transparent background (no tile). Size it with `size-*`. */
export function ZenbuIcon({ className }: ZenbuLogoProps) {
  return (
    <svg viewBox="15 15 90 90" aria-hidden="true" className={cn("shrink-0", className)}>
      <Halves />
    </svg>
  );
}

/** Single-colour mark (inherits `currentColor`), cropped to the circle. */
export function ZenbuMark({ className }: ZenbuLogoProps) {
  return (
    <svg viewBox="17 17 86 86" aria-hidden="true" className={cn("shrink-0", className)}>
      <Halves mono />
    </svg>
  );
}

/**
 * Full logo: the mark followed by the name. Letters inherit `currentColor`.
 * Size it by height (e.g. `h-8 w-auto`).
 */
export function ZenbuLogo({ className }: ZenbuLogoProps) {
  return (
    <svg
      viewBox="16 14 394 92"
      role="img"
      aria-label="Zenbu"
      className={cn("shrink-0", className)}
    >
      <Halves />
      <path transform="translate(120 96)" d={LOGO_WORD} fill="currentColor" />
    </svg>
  );
}
