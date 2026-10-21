"use client";

import { useEffect } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";

const SCALE_CLASSES = [
  "ui-scale-minimal",
  "ui-scale-compact",
  "ui-scale-comfortable",
  "ui-scale-large",
] as const;

export function UiScaleApplicator() {
  const uiScale = usePrefs((p) => p.uiScale).data;

  useEffect(() => {
    const html = document.documentElement;
    SCALE_CLASSES.forEach((c) => html.classList.remove(c));
    html.classList.add(`ui-scale-${uiScale ?? "comfortable"}`);
  }, [uiScale]);

  return null;
}
