"use client";

import { useEffect } from "react";

import { usePrefs } from "@/lib/prefs/usePrefs";

import { ThemeProvider } from "./theme";
import { UiScaleApplicator } from "./ui-scale-applicator";

/**
 * Theme + device-pref appliers. Holds rendering until prefs load from IndexedDB (a few ms),
 * like the old PersistGate did, so the default primary color / UI scale never flash.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  const { isPending: prefsPending } = usePrefs();

  useEffect(() => {
    const handleContextMenu = (e: Event) => e.preventDefault();
    document.addEventListener("contextmenu", handleContextMenu);
    return () => document.removeEventListener("contextmenu", handleContextMenu);
  }, []);

  return (
    <ThemeProvider
      attribute="class" // ← critical: toggles class="dark" on <html>
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <UiScaleApplicator />
      {prefsPending ? null : children}
    </ThemeProvider>
  );
}
