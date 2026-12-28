import type { BenchmarkResult } from "@/features/ai/types";

export type Theme = "light" | "dark" | "system";
export type UiScale = "minimal" | "compact" | "comfortable" | "large";
export type ActiveContext = "work" | "personal" | "all";
export type BackgroundTint =
  | "default"
  | "neutral"
  | "sand"
  | "rose"
  | "mint"
  | "sky"
  | "lavender"
  | "amoled";

/** Device-level preferences. Theme is owned by next-themes, not stored here. */
export interface Prefs {
  currency: string;
  primaryColor: string;
  backgroundTint: BackgroundTint;
  workColor: string;
  personalColor: string;
  activeContext: ActiveContext;
  uiScale: UiScale;
  navItemOrder: string[];
  navShowLabels: boolean;
  deviceId: string | null;
  premiumPopupDismissedAt: number | null;
  /** On-device assistant: latest speed check on this device. */
  aiBenchmark: BenchmarkResult | null;
  /** On-device assistant: the model the person chose in Settings (null until they choose). */
  aiModelId: string | null;
  /** On-device assistant: the model whose files are on this device (null until one has been downloaded). */
  aiDownloadedModelId: string | null;
  /** On-device assistant: the voice (speech-to-text) model the person chose in Settings. */
  sttModelId: string | null;
  /** On-device assistant: voice models whose files are on this device. */
  sttDownloadedIds: string[];
  /** Milliseconds each voice model took to read a 3 second test clip on this device (see Settings, Check my device). */
  sttBenchmarks: Record<string, number>;
  /** On-device assistant: read replies aloud after the person spoke to it. */
  aiSpeakReplies: boolean;
  /** On-device assistant: the natural (neural) reply voice has been downloaded to this device. */
  ttsDownloaded: boolean;
  /** On-device assistant: the neural voice the person chose for spoken replies. */
  ttsVoiceId: string;
  /** On-device assistant: the bill-scanning tips have been shown once. */
  aiScanTipsSeen: boolean;
  /** True once the person has seen the tips for photographing a printed prescription. */
  aiRxTipsSeen: boolean;
  /** On-device assistant: model ids that failed to load on this device. */
  aiFailedModels: string[];
  /** On-device assistant: model being loaded right now; still set after a crash. */
  aiLoadingModelId: string | null;
  /** Back up to Google Drive automatically after changes (when Drive is connected). */
  driveAutoSync: boolean;
  /**
   * Firebase uid this device last restored from or synced with Drive. Automatic backup uploads the whole
   * local state, so it stays off until this matches: a new or reinstalled device must Restore or Sync once,
   * or an empty device would overwrite the backup on Drive. Device only.
   */
  driveBaselineUid: string | null;
  /** When this device last finished a Drive sync (ms). Per device: Firestore's value is shared by every device. */
  driveLastSyncAt: number;
  /** Money in the bank on a given day (YYYY-MM-DD), the starting point for the forecast. Device only. */
  cashBalance: { amount: number; asOf: string } | null;
  /** Work history import: the git author emails and working schedule last used. */
  workSchedule: WorkSchedule | null;
}

export interface WorkSchedule {
  emails: string;
  dailyHours: number;
  /** Working weekdays, 0 = Sunday. */
  weekdays: number[];
}

export const DEFAULT_PRIMARY_COLOR = "oklch(0.749 0.128 269.9)"; // #8EA9FF
export const DEFAULT_WORK_COLOR = "oklch(0.60 0.2 220)";
export const DEFAULT_PERSONAL_COLOR = "oklch(0.65 0.18 145)";

/**
 * App background tints. Each sets the hue plus the background chroma per theme
 * (lightness stays fixed in globals.css), so every tint works in both light
 * and dark mode. The sidebar and dark surfaces (cards, popovers, glass header)
 * scale their chroma from the background's; light cards/popovers and the
 * light glass header are white by default, so they carry their own
 * lightness/chroma (the header a little stronger, so its tint shows through
 * the transparency). `swatch` is the preview colour shown in Settings.
 */
export const BACKGROUND_TINTS: {
  value: BackgroundTint;
  label: string;
  hue: number;
  chromaLight: number;
  chromaDark: number;
  cardLightnessLight: number;
  cardChromaLight: number;
  glassLightnessLight: number;
  glassChromaLight: number;
  swatch: string;
}[] = [
  { value: "default", label: "Default", hue: 265, chromaLight: 0.008, chromaDark: 0.03, cardLightnessLight: 1, cardChromaLight: 0, glassLightnessLight: 1, glassChromaLight: 0, swatch: "oklch(0.9 0.03 265)" },
  { value: "neutral", label: "Neutral", hue: 265, chromaLight: 0, chromaDark: 0.004, cardLightnessLight: 1, cardChromaLight: 0, glassLightnessLight: 1, glassChromaLight: 0, swatch: "oklch(0.9 0 0)" },
  { value: "sand", label: "Sand", hue: 75, chromaLight: 0.018, chromaDark: 0.012, cardLightnessLight: 0.993, cardChromaLight: 0.006, glassLightnessLight: 0.978, glassChromaLight: 0.016, swatch: "oklch(0.9 0.05 75)" },
  { value: "rose", label: "Rose", hue: 15, chromaLight: 0.014, chromaDark: 0.014, cardLightnessLight: 0.993, cardChromaLight: 0.005, glassLightnessLight: 0.978, glassChromaLight: 0.013, swatch: "oklch(0.9 0.05 15)" },
  { value: "mint", label: "Mint", hue: 165, chromaLight: 0.014, chromaDark: 0.016, cardLightnessLight: 0.993, cardChromaLight: 0.005, glassLightnessLight: 0.978, glassChromaLight: 0.013, swatch: "oklch(0.9 0.05 165)" },
  { value: "sky", label: "Sky", hue: 230, chromaLight: 0.018, chromaDark: 0.032, cardLightnessLight: 0.993, cardChromaLight: 0.006, glassLightnessLight: 0.978, glassChromaLight: 0.016, swatch: "oklch(0.9 0.05 230)" },
  { value: "lavender", label: "Lavender", hue: 300, chromaLight: 0.016, chromaDark: 0.03, cardLightnessLight: 0.993, cardChromaLight: 0.006, glassLightnessLight: 0.978, glassChromaLight: 0.014, swatch: "oklch(0.9 0.05 300)" },
  // Neutral in light mode; pure black in dark mode (globals.css override).
  { value: "amoled", label: "AMOLED", hue: 265, chromaLight: 0, chromaDark: 0.004, cardLightnessLight: 1, cardChromaLight: 0, glassLightnessLight: 1, glassChromaLight: 0, swatch: "oklch(0 0 0)" },
];

export const DEFAULT_PREFS: Prefs = {
  currency: "INR",
  primaryColor: DEFAULT_PRIMARY_COLOR,
  backgroundTint: "default",
  workColor: DEFAULT_WORK_COLOR,
  personalColor: DEFAULT_PERSONAL_COLOR,
  activeContext: "all",
  uiScale: "comfortable",
  navItemOrder: [],
  navShowLabels: true,
  deviceId: null,
  premiumPopupDismissedAt: null,
  aiBenchmark: null,
  aiModelId: null,
  aiDownloadedModelId: null,
  aiScanTipsSeen: false,
  aiRxTipsSeen: false,
  sttModelId: null,
  sttDownloadedIds: [],
  sttBenchmarks: {},
  aiSpeakReplies: true,
  ttsDownloaded: false,
  ttsVoiceId: "af_heart",
  aiFailedModels: [],
  aiLoadingModelId: null,
  driveAutoSync: true,
  driveBaselineUid: null,
  driveLastSyncAt: 0,
  cashBalance: null,
  workSchedule: null,
};
