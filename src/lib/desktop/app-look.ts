import { type ColourPair, DARK_PAIRS, LIGHT_PAIRS } from "@/lib/prefs/accents";
import { distance } from "@/lib/prefs/colour";

/** Android only, in a build that has the icons. */
export const canFollowColours = (): boolean => typeof window !== "undefined" && !!window.PulseNative?.setAppLook;

/** The name of a pair's icon (scripts/android-looks.mjs). Android only shows icons that come with the app, so a custom pair gets the nearest. */
export function lookKey(pair: ColourPair): string {
  const list = pair.dark ? DARK_PAIRS : LIGHT_PAIRS;
  const off = (p: ColourPair) => distance(p.top, pair.top) + distance(p.below, pair.below) / 2;
  const nearest = list.find((p) => p.label === pair.label) ?? list.reduce((a, b) => (off(b) < off(a) ? b : a));
  return nearest.label.toLowerCase().replace(/\W+/g, "_");
}

/** Tells the shell which icon to wear. It changes the icon once the app is left, and does nothing when it already has it. */
export function applyLook(pair: ColourPair, follow: boolean): void {
  if (canFollowColours()) window.PulseNative?.setAppLook?.(follow ? lookKey(pair) : "");
}
