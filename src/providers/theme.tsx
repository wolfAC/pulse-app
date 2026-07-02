"use client";

import { RootState } from "@/store";
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
} from "next-themes";
import { useEffect } from "react";
import { useSelector } from "react-redux";

function PrimaryColorInjector() {
  const primaryColor = useSelector((state: RootState) => state.app.primaryColor);
  const workColor = useSelector((state: RootState) => state.app.workColor);
  const personalColor = useSelector((state: RootState) => state.app.personalColor);
  const activeContext = useSelector((state: RootState) => state.app.activeContext);

  const effectiveColor =
    activeContext === "work" ? workColor :
    activeContext === "personal" ? personalColor :
    primaryColor;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--primary", effectiveColor);
    root.style.setProperty("--ring", effectiveColor);
    root.style.setProperty("--accent", effectiveColor);
    root.style.setProperty("--sidebar-primary", effectiveColor);
    root.style.setProperty("--chart-1", effectiveColor);
    root.style.setProperty("--work-primary", workColor);
    root.style.setProperty("--personal-primary", personalColor);
  }, [effectiveColor, workColor, personalColor]);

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
