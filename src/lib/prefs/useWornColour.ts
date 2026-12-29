import { useSyncExternalStore } from "react";

import { inTheme, pairOf } from "./accents";
import { usePrefs } from "./usePrefs";

const DARK = "(prefers-color-scheme: dark)";
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(DARK);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** The colours being worn, as `prefs.primaryColor` writes them: the picked pair, in the device's own light or dark while it follows that. */
export function useWornColour(): { colour: string | undefined; followsSystem: boolean } {
  const saved = usePrefs((p) => p.primaryColor).data;
  const followsSystem = usePrefs((p) => p.followSystem).data ?? true;
  const systemDark = useSyncExternalStore(subscribe, () => window.matchMedia(DARK).matches, () => false);
  return { colour: saved && followsSystem ? inTheme(pairOf(saved), systemDark).top : saved, followsSystem };
}
