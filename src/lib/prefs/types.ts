export type Theme = "light" | "dark" | "system";
export type UiScale = "minimal" | "compact" | "comfortable" | "large";
export type ActiveContext = "work" | "personal" | "all";

/** Device-level preferences. Theme is owned by next-themes, not stored here. */
export interface Prefs {
  currency: string;
  primaryColor: string;
  workColor: string;
  personalColor: string;
  activeContext: ActiveContext;
  uiScale: UiScale;
  navItemOrder: string[];
  navShowLabels: boolean;
  deviceId: string | null;
  premiumPopupDismissedAt: number | null;
}

export const DEFAULT_PRIMARY_COLOR = "oklch(0.65 0.2 250)";
export const DEFAULT_WORK_COLOR = "oklch(0.60 0.2 220)";
export const DEFAULT_PERSONAL_COLOR = "oklch(0.65 0.18 145)";

export const DEFAULT_PREFS: Prefs = {
  currency: "INR",
  primaryColor: DEFAULT_PRIMARY_COLOR,
  workColor: DEFAULT_WORK_COLOR,
  personalColor: DEFAULT_PERSONAL_COLOR,
  activeContext: "all",
  uiScale: "comfortable",
  navItemOrder: [],
  navShowLabels: true,
  deviceId: null,
  premiumPopupDismissedAt: null,
};
