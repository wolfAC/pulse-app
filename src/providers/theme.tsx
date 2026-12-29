"use client";

import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
  useTheme,
} from "next-themes";
import { useEffect } from "react";
import { applyLook } from "@/lib/desktop/app-look";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useWornColour } from "@/lib/prefs/useWornColour";
import { isLightTop, pairOf } from "@/lib/prefs/accents";

/** Puts the pair of colours picked in the settings on <html> (tokens: app/plates.css). */
function PairInjector() {
  const { colour: top, followsSystem } = useWornColour();
  const follow = usePrefs((p) => !!p.iconFollowsColours).data;
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (!top) return;
    const pair = pairOf(top);
    const { style, dataset } = document.documentElement;
    style.setProperty("--pair-top", pair.top);
    style.setProperty("--pair-top-ink", pair.topInk);
    style.setProperty("--pair-bottom", pair.below);
    style.setProperty("--pair-ink", pair.ink);
    dataset.pair = pair.look ?? pair.label;
    dataset.top = isLightTop(pair) ? "light" : "dark";
  }, [top]);

  useEffect(() => {
    if (top && follow !== undefined) applyLook(pairOf(top), follow);
  }, [top, follow]);

  // The theme follows the page, for the splash, the login and the phone's own bars.
  const wanted = top && (followsSystem ? "system" : pairOf(top).dark ? "dark" : "light");
  useEffect(() => {
    if (wanted && theme !== wanted) setTheme(wanted);
  }, [wanted, theme, setTheme]);

  return null;
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props} disableTransitionOnChange>
      <PairInjector />
      {children}
    </NextThemesProvider>
  );
}
