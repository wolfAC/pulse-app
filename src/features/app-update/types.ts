export type AppUpdatePhase =
  | "idle" // nothing known, or up to date
  | "available" // a newer version exists
  | "downloading"
  | "installing" // downloaded; the app restarts when this finishes
  | "handed-off" // Android: the system downloader has the file, the person installs it
  | "error";

export interface AppUpdateState {
  phase: AppUpdatePhase;
  version?: string;
  notes?: string;
  /** The person finishes the install themselves (Android APK). */
  manual?: boolean;
  /** Bytes received so far. */
  downloaded: number;
  /** Size of the download when known; absent means show an indeterminate bar. */
  total?: number;
  error?: string;
  dialogOpen: boolean;
  lastCheckedAt?: number;
}

export const INITIAL_UPDATE_STATE: AppUpdateState = { phase: "idle", downloaded: 0, dialogOpen: false };
