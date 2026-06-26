/**
 * Drive Service — client-side proxy for the Drive server-side API routes.
 *
 * Architecture notes:
 * - All 8 Drive API routes are server-side premium-gated: each route calls
 *   `hasPremiumFeatureServer(uid, PREMIUM_FEATURES.DRIVE_SYNC)` before
 *   processing and returns HTTP 402 if the user lacks an active premium
 *   subscription. This enforces the gate at the API layer; bypassing the UI
 *   gate (e.g. a direct HTTP call) still won't work.
 * - OAuth scope: `https://www.googleapis.com/auth/drive.appdata` only.
 *   This grants access exclusively to the hidden Application Data folder —
 *   the user's regular Drive files are never visible to the app.
 * - Backup filename: `pulse-backup.json` stored in `appDataFolder`.
 * - Conflict resolution: last-write-wins (LWW) by `updatedAt` for business-key
 *   duplicates. True ID collisions where both sides changed since the last sync
 *   surface a `SyncConflict` in the conflict dialog for the user to resolve.
 *
 * Routes proxied here:
 *   GET  /api/drive/auth-url         — generate OAuth consent URL
 *   POST /api/drive/exchange-code    — exchange auth code for tokens
 *   GET  /api/drive/access-token     — return (and auto-refresh) stored token
 *   POST /api/drive/refresh-token    — force-refresh the stored token
 *   POST /api/drive/revoke-token     — revoke token + delete Firestore integration
 *   GET  /api/drive/backup-metadata  — check if pulse-backup.json exists on Drive
 *   POST /api/drive/upload-backup    — upload backup JSON through the server proxy
 *   GET  /api/drive/download-backup  — download backup JSON through the server proxy
 */
import { API_BASE } from "@/lib/api";
import { electronFetch } from "@/lib/electron-fetch";

export const driveService = {
  /**
   * Returns true if the user has an active, connected Drive integration.
   * Returns false (not throws) on 400 (not connected), 401 (unauthenticated),
   * or 402 (no premium subscription).
   */
  async checkConnection(): Promise<boolean> {
    const token = await this.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/access-token`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (response.status === 400) return false; // Not connected
    if (response.status === 401 || response.status === 402) return false; // Unauthenticated or no premium
    if (!response.ok) throw new Error("Failed to check drive connection");
    return true;
  },

  /**
   * Returns the Google OAuth consent URL. The server generates the URL using
   * the `drive.appdata` scope and the configured redirect URI.
   * Requires premium — returns HTTP 402 if not subscribed.
   */
  async getAuthUrl(): Promise<string> {
    const response = await electronFetch(`${API_BASE}/api/drive/auth-url`, {
      headers: {
        Authorization: `Bearer ${await this.getAuthToken()}`,
      },
    });
    if (!response.ok) throw new Error(`Failed to get auth URL (HTTP ${response.status})`);
    const { url } = await response.json();
    return url;
  },

  /**
   * Returns the current valid access token (auto-refreshed if within 60s of
   * expiry). Throws if the user is not connected or the session has expired.
   * Requires premium — returns HTTP 402 if not subscribed.
   */
  async getAccessToken(): Promise<{ accessToken: string; expiry: number }> {
    const token = await this.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/access-token`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Failed to get access token");
    }

    const { accessToken, expiry } = await response.json();
    return { accessToken, expiry };
  },

  /**
   * Force-refreshes the stored OAuth token via the server. Useful when the
   * caller knows the token has expired ahead of making a batch of Drive calls.
   * Requires premium — returns HTTP 402 if not subscribed.
   */
  async refreshToken(): Promise<void> {
    const token = await this.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/refresh-token`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) throw new Error("Failed to refresh Drive token");
  },

  /**
   * Revokes the Google OAuth token and deletes the Firestore integration
   * document (`users/{uid}/integrations/googleDrive`).
   * Requires premium — returns HTTP 402 if not subscribed.
   */
  async revokeToken(): Promise<{ revoked: boolean }> {
    const token = await this.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/revoke-token`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) throw new Error("Failed to revoke token");
    return await response.json();
  },

  /**
   * Checks whether `pulse-backup.json` exists in the user's Drive appDataFolder.
   * Returns `{ exists: false }` if no backup is found; otherwise returns
   * `{ exists: true, id, modifiedTime }`.
   * Requires premium — returns HTTP 402 if not subscribed.
   */
  async getBackupMetadata(): Promise<
    | { exists: false }
    | { exists: true; id: string; modifiedTime: string }
  > {
    const token = await this.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/backup-metadata`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) throw new Error("Failed to get backup metadata");
    return await response.json();
  },

  /**
   * Uploads a JSON backup payload to Drive via the server proxy.
   * The server retrieves a fresh access token, finds (or creates)
   * `pulse-backup.json` in appDataFolder, and performs a multipart PATCH/POST.
   * Requires premium — returns HTTP 402 if not subscribed.
   */
  async uploadBackup(content: string): Promise<void> {
    const token = await this.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/upload-backup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ content }),
    });
    if (!response.ok) throw new Error("Failed to upload backup to Drive");
  },

  /**
   * Downloads the raw JSON content of `pulse-backup.json` from Drive via the
   * server proxy. Returns the raw JSON string for the caller to parse.
   * Requires premium — returns HTTP 402 if not subscribed.
   */
  async downloadBackup(): Promise<string> {
    const token = await this.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/download-backup`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) throw new Error("Failed to download backup from Drive");
    const { content } = await response.json();
    return content;
  },

  /**
   * Returns the current Firebase ID token for the authenticated user.
   * All server-side Drive routes require this as a Bearer token so they can
   * verify the caller's identity via Firebase Admin SDK before performing any
   * Drive operation.
   */
  async getAuthToken(): Promise<string> {
    const { auth } = await import("@/lib/firebase/firebase");
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      console.warn("[DriveService] auth.currentUser uid=", auth.currentUser.uid, "token.length=", token?.length);
      return token;
    }
    console.warn("[DriveService] auth.currentUser is null — waiting for onAuthStateChanged");
    // Firebase may still be restoring auth state from IndexedDB on first load.
    // Wait for the first auth state change before giving up.
    return new Promise<string>((resolve, reject) => {
      const unsub = auth.onAuthStateChanged((user) => {
        unsub();
        console.warn("[DriveService] onAuthStateChanged user=", user?.uid ?? "null");
        if (!user) {
          reject(new Error("User must be signed in"));
          return;
        }
        user.getIdToken().then((token) => {
          console.warn("[DriveService] getIdToken resolved, length=", token?.length);
          resolve(token);
        }).catch((err) => {
          console.warn("[DriveService] getIdToken threw:", err?.code, err?.message);
          reject(new Error("User must be signed in"));
        });
      });
    });
  },
};
