import { DEFAULT_PRIMARY_COLOR } from "./accents";
import type { BenchmarkResult } from "@/features/ai/types";

export type Theme = "light" | "dark" | "system";
export type UiScale = "compact" | "comfortable" | "large";
export type ActiveContext = "work" | "personal" | "all";

/** Device-level preferences. Theme is owned by next-themes, not stored here. */
export interface Prefs {
  currency: string;
  /** The pair of colours: see accents.ts. */
  primaryColor: string;
  /** Light or dark as the device is; off once Light, Dark or a custom pair is picked. */
  followSystem: boolean;
  /** The last pair of one's own colours, kept while another pair is worn. */
  customColor?: string;
  /** Android: the icon on the home screen and the opening screen wear the colours too. Off unless switched on. */
  iconFollowsColours?: boolean;
  activeContext: ActiveContext;
  uiScale: UiScale;
  navItemOrder: string[];
  /** Areas switched off in the menu settings, by href. Their data stays. */
  hiddenAreas: string[];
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

export const DEFAULT_PREFS: Prefs = {
  currency: "INR",
  primaryColor: DEFAULT_PRIMARY_COLOR,
  followSystem: true,
  activeContext: "all",
  uiScale: "comfortable",
  navItemOrder: [],
  hiddenAreas: [],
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
