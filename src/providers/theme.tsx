"use client";

import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
} from "next-themes";
import { useEffect } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import {
  BACKGROUND_TINTS,
  DEFAULT_PERSONAL_COLOR,
  DEFAULT_PRIMARY_COLOR,
  DEFAULT_WORK_COLOR,
} from "@/lib/prefs/types";

function PrimaryColorInjector() {
  const primaryColor = usePrefs((p) => p.primaryColor).data ?? DEFAULT_PRIMARY_COLOR;
  const workColor = usePrefs((p) => p.workColor).data ?? DEFAULT_WORK_COLOR;
  const personalColor = usePrefs((p) => p.personalColor).data ?? DEFAULT_PERSONAL_COLOR;
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const backgroundTint = usePrefs((p) => p.backgroundTint).data ?? "default";

  const effectiveColor =
    activeContext === "work" ? workColor :
    activeContext === "personal" ? personalColor :
    primaryColor;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--brand", effectiveColor);
    root.style.setProperty("--work-primary", workColor);
    root.style.setProperty("--personal-primary", personalColor);
  }, [effectiveColor, workColor, personalColor]);

  useEffect(() => {
    const tint =
      BACKGROUND_TINTS.find((t) => t.value === backgroundTint) ?? BACKGROUND_TINTS[0];
    const root = document.documentElement;
    // Lets globals.css apply tint-specific overrides (e.g. AMOLED black).
    root.dataset.bgTint = tint.value;
    root.style.setProperty("--bg-hue", String(tint.hue));
    root.style.setProperty("--bg-chroma-light", String(tint.chromaLight));
    root.style.setProperty("--bg-chroma-dark", String(tint.chromaDark));
  }, [backgroundTint]);

  return null;
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props} disableTransitionOnChange>
      <PrimaryColorInjector />
      {children}
    </NextThemesProvider>
  );
}
