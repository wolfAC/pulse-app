"use client";

import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
} from "next-themes";
import { useEffect } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PRIMARY_COLOR } from "@/lib/prefs/types";

function PrimaryColorInjector() {
  const primaryColor = usePrefs((p) => p.primaryColor).data ?? DEFAULT_PRIMARY_COLOR;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--primary", primaryColor);
    root.style.setProperty("--ring", primaryColor);
    root.style.setProperty("--accent", primaryColor);
    root.style.setProperty("--sidebar-primary", primaryColor);
    root.style.setProperty("--chart-1", primaryColor);
  }, [primaryColor]);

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
