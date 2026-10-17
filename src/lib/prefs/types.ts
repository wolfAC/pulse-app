export type Theme = "light" | "dark" | "system";
export type UiScale = "minimal" | "compact" | "comfortable" | "large";

/** Device-level preferences. Theme is owned by next-themes, not stored here. */
export interface Prefs {
  currency: string;
  primaryColor: string;
  uiScale: UiScale;
  navItemOrder: string[];
  navShowLabels: boolean;
  deviceId: string | null;
  premiumPopupDismissedAt: number | null;
}

export const DEFAULT_PRIMARY_COLOR = "oklch(0.65 0.2 250)";

export const DEFAULT_PREFS: Prefs = {
  currency: "INR",
  primaryColor: DEFAULT_PRIMARY_COLOR,
  uiScale: "comfortable",
  navItemOrder: [],
  navShowLabels: true,
  deviceId: null,
  premiumPopupDismissedAt: null,
};
