"use client";

import { useEffect } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store";

const SCALE_CLASSES = [
  "ui-scale-minimal",
  "ui-scale-compact",
  "ui-scale-comfortable",
  "ui-scale-large",
] as const;

export function UiScaleApplicator() {
  const uiScale = useSelector((state: RootState) => state.app.uiScale);

  useEffect(() => {
    const html = document.documentElement;
    SCALE_CLASSES.forEach((c) => html.classList.remove(c));
    html.classList.add(`ui-scale-${uiScale ?? "comfortable"}`);
  }, [uiScale]);

  return null;
}
