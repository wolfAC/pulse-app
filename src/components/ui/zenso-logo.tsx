import { cn } from "@/lib/utils";

// Brand geometry, "Whole": a circle cut in two by a Z. Kept in sync with
// public/brand/*.svg, app/icon.svg, app/opengraph-image.tsx, the Android
// vectors and the PNG app icons.
// Mark units: 120×120 box, circle of radius 43 centred on 60,60.
export const LOGO_UPPER = "M21.55 40.75H91.24L53.24 70.75H101.63A43 43 0 0 0 21.55 40.75Z";
export const LOGO_LOWER = "M98.45 79.25H28.76L66.76 49.25H18.37A43 43 0 0 0 98.45 79.25Z";
// "zenso" in Geist Bold, outlined. Baseline at y 0.
export const LOGO_WORD =
  "M55.4 0L5.2 0L5.2-12.3L35.9-44.1L6.5-44.1L6.5-55.7L54.6-55.7L54.6-43.5L23.4-11.7L55.4-11.7L55.4 0ZM85.8 1.3Q77.3 1.3 71-2.3Q64.7-5.9 61.2-12.5Q57.7-19 57.7-27.9Q57.7-36.7 61.2-43.2Q64.7-49.7 70.9-53.4Q77.2-57 85.7-57Q94-57 100.2-53.4Q106.3-49.7 109.7-43Q113-36.2 113-26.8L113-23.7L73.8-23.7Q74.2-17.1 77.4-13.8Q80.7-10.6 86.1-10.6Q90.1-10.6 92.7-12.3Q95.4-13.9 96.5-17.4L112.2-16.4Q110-8.1 103-3.4Q95.9 1.3 85.8 1.3ZM73.8-33.3L97-33.3Q96.7-39.4 93.7-42.4Q90.6-45.5 85.7-45.5Q80.8-45.5 77.6-42.3Q74.5-39.1 73.8-33.3ZM134.6 0L119 0L119-55.7L133-55.7L133.6-39.4L131.7-39.9Q132.5-46.2 135-49.9Q137.6-53.7 141.4-55.3Q145.3-57 149.9-57Q155.9-57 160.1-54.4Q164.3-51.8 166.6-47.1Q168.8-42.3 168.8-35.9L168.8 0L153.2 0L153.2-30.7Q153.2-35.1 152.5-38.3Q151.7-41.4 149.9-43Q148-44.6 144.7-44.6Q139.8-44.6 137.2-41Q134.6-37.4 134.6-30.7L134.6 0ZM201.3 1.3Q192.3 1.3 186.5-1.2Q180.7-3.6 177.8-7.9Q174.9-12.1 174.5-17.6L190.3-18.1Q191-14.1 193.5-12Q196-9.8 201.3-9.8Q205.5-9.8 207.7-11.2Q210-12.6 210-15.4Q210-17.2 209.1-18.3Q208.3-19.5 205.9-20.3Q203.5-21.2 198.8-21.9Q190.1-23.5 185.2-25.6Q180.2-27.8 178.2-31.1Q176.2-34.3 176.2-39.1Q176.2-47.1 182.4-52.1Q188.7-57 201-57Q209.5-57 214.8-54.5Q220.2-52 222.9-47.6Q225.7-43.3 226.1-37.9L210.5-37.2Q210.4-39.8 209.3-41.8Q208.2-43.8 206.1-44.9Q204-46 200.8-46Q196.7-46 194.5-44.3Q192.3-42.5 192.3-39.7Q192.3-37.7 193.2-36.4Q194.1-35.1 196.3-34.2Q198.5-33.4 202.3-32.9Q211.1-31.6 216.3-29.4Q221.5-27.3 223.8-23.9Q226-20.5 226-15.6Q226-7.5 219.4-3.1Q212.8 1.3 201.3 1.3ZM257.4 1.3Q248.9 1.3 242.5-2.3Q236.2-5.9 232.6-12.5Q229.1-19 229.1-27.9Q229.1-36.7 232.6-43.2Q236.2-49.7 242.5-53.4Q248.9-57 257.4-57Q265.9-57 272.3-53.4Q278.6-49.7 282.2-43.2Q285.7-36.7 285.7-27.9Q285.7-19 282.2-12.5Q278.6-5.9 272.3-2.3Q265.9 1.3 257.4 1.3ZM257.4-10.7Q263.2-10.7 266.4-15.2Q269.7-19.8 269.7-27.9Q269.7-36 266.4-40.5Q263.2-45 257.4-45Q251.6-45 248.3-40.5Q245.1-36 245.1-27.9Q245.1-19.8 248.3-15.2Q251.6-10.7 257.4-10.7Z";
export const LOGO_WORD_VIEWBOX = "5 -57.5 281 59";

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

interface ZensoLogoProps {
  className?: string;
}

/** App icon: the mark on a transparent background (no tile). Size it with `size-*`. */
export function ZensoIcon({ className }: ZensoLogoProps) {
  return (
    <svg viewBox="15 15 90 90" aria-hidden="true" className={cn("shrink-0", className)}>
      <Halves />
    </svg>
  );
}

/** Single-colour mark (inherits `currentColor`), cropped to the circle. */
export function ZensoMark({ className }: ZensoLogoProps) {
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
export function ZensoLogo({ className }: ZensoLogoProps) {
  return (
    <svg
      viewBox="16 14 391 92"
      role="img"
      aria-label="Zenso"
      className={cn("shrink-0", className)}
    >
      <Halves />
      <path transform="translate(120 88)" d={LOGO_WORD} fill="currentColor" />
    </svg>
  );
}
