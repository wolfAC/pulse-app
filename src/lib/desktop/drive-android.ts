/**
 * Google Drive permission on Android, through Google Play services (MainActivity.kt). Android shows its own sheet inside
 * the app and keeps the grant itself: asking again without the sheet gives a fresh token, so there is no refresh token.
 */

interface DriveResult {
  accessToken?: string;
  /** The person has to agree first, and the sheet was not allowed. */
  needsConsent?: boolean;
  cancelled?: boolean;
  error?: string;
}

interface DriveBridge {
  driveToken?: (email: string, interactive: boolean, staleToken: string, callbackId: string) => void;
}

declare global {
  interface Window {
    __pulseDriveToken?: (callbackId: string, result: DriveResult) => void;
  }
}

const bridge = () => (typeof window === "undefined" ? undefined : (window.PulseNative as DriveBridge | undefined));

export const hasNativeDrive = (): boolean => typeof bridge()?.driveToken === "function";

// Sync and auto backup can ask at the same moment, so every question keeps its own answer.
const waiting = new Map<string, (result: DriveResult) => void>();

/** Asks for `email`, the account signed in to the app, so a backup never lands in another account of the phone. */
export function requestDriveToken(email: string, { interactive = false, staleToken = "" } = {}): Promise<DriveResult> {
  const native = bridge();
  if (!native?.driveToken) return Promise.resolve({ error: "Native Drive access is not available" });
  window.__pulseDriveToken = (id, result) => {
    waiting.get(id)?.(result);
    waiting.delete(id);
  };
  const id = crypto.randomUUID();
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    native.driveToken!(email, interactive, staleToken, id);
  });
}
