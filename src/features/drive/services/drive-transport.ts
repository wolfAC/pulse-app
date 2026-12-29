// --- Electron-only Drive helpers (bypass the Vercel proxy) ---
// Electron stores tokens directly in Firestore; these helpers read them back
// and call Google Drive's REST API directly, the same way connect does.

import { hasNativeDrive, requestDriveToken } from "@/lib/desktop/drive-android";
import { requestGoogleToken, requestPublicGoogleToken } from "@/lib/desktop/google-token";
import { getIOSClientId } from "@/lib/firebase/auth-ios";
import { isIOS } from "@/lib/desktop/tauri-bridge";
import { pickRefreshClient } from "./refresh-client";

interface ElectronDriveIntegration {
  accessToken: string;
  refreshToken: string;
  expiry: number;
  connected: boolean;
  /** OAuth client that issued the refresh token. Missing on older documents: the desktop client. */
  clientId?: string;
}

/** The saved Drive authorisation was rejected for good; the user must connect again. */
export class DriveReconnectError extends Error {
  constructor() {
    super("Google Drive needs to be reconnected. Open Settings and tap Connect to authorise again.");
    this.name = "DriveReconnectError";
  }
}

/** The last token Android gave out, to have it replaced when Drive refuses it. */
let androidToken = "";

async function getAndroidDriveToken(email: string, replace: boolean): Promise<string> {
  const res = await requestDriveToken(email, { staleToken: replace ? androidToken : "" });
  if (res.needsConsent) throw new DriveReconnectError();
  if (!res.accessToken) throw new Error(res.error ?? "Google Drive gave no access");
  androidToken = res.accessToken;
  return androidToken;
}

export async function getElectronDriveToken(forceRefresh = false): Promise<string> {
  const { auth, db } = await import("@/lib/firebase/firebase");
  const { doc, getDoc, updateDoc } = await import("firebase/firestore");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("User must be signed in");

  const snap = await getDoc(doc(db, "users", uid, "integrations", "googleDrive"));
  if (!snap.exists()) throw new Error("Drive not connected");
  const data = snap.data() as ElectronDriveIntegration;
  if (!data.connected) throw new Error("Drive not connected");

  const client = pickRefreshClient(data.clientId, getIOSClientId(), isIOS(), hasNativeDrive());
  if (client.kind === "android") return getAndroidDriveToken(auth.currentUser?.email ?? "", forceRefresh);

  if (forceRefresh || data.expiry - Date.now() < 60_000) {
    // A refresh token only works with the client that issued it. iOS-issued tokens (public client,
    // no secret) refresh from any device; desktop-issued ones need the desktop secret, which an iOS
    // build does not carry: ask to reconnect there, without marking Drive disconnected for the
    // devices that can still refresh it.
    if (client.kind === "reconnect") throw new DriveReconnectError();
    const refreshParams = { refresh_token: data.refreshToken, grant_type: "refresh_token" };
    const res =
      client.kind === "public"
        ? await requestPublicGoogleToken(client.clientId, refreshParams)
        : await requestGoogleToken(refreshParams);
    if (!res.ok) {
      // 400/401 (invalid_grant, invalid_client, unauthorized_client) means this
      // refresh token cannot be used with this app's OAuth client, e.g. it was issued
      // to another client or revoked. Retrying never helps: flag it as disconnected.
      if (res.status === 400 || res.status === 401) {
        await updateDoc(doc(db, "users", uid, "integrations", "googleDrive"), {
          connected: false,
          updatedAt: Date.now(),
        }).catch(() => {});
        console.error("Drive refresh rejected:", res.data.error, res.data.error_description);
        throw new DriveReconnectError();
      }
      throw new Error(
        [res.data.error, res.data.error_description].filter(Boolean).join(": ") ||
          `Token refresh failed (${res.status})`,
      );
    }
    const { access_token, expires_in } = res.data;
    if (!access_token || !expires_in) throw new Error("Token refresh returned no access token");
    await updateDoc(doc(db, "users", uid, "integrations", "googleDrive"), {
      accessToken: access_token,
      expiry: Date.now() + expires_in * 1000,
      updatedAt: Date.now(),
    });
    return access_token;
  }

  return data.accessToken;
}

export async function driveUploadDirect(token: string, content: string): Promise<void> {
  const listRes = await fetch(
    "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'pulse-backup.json'&fields=files(id)",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!listRes.ok) throw new Error(`Drive file list failed (${listRes.status})`);
  const { files } = await listRes.json();
  const fileId: string | null = files?.[0]?.id ?? null;

  const metadata = fileId
    ? { name: "pulse-backup.json" }
    : { name: "pulse-backup.json", parents: ["appDataFolder"] };
  const boundary = "pulse_boundary";
  const multipartBody = [
    `--${boundary}\r\n`,
    `Content-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\n`,
    `Content-Type: application/json\r\n\r\n`,
    content,
    `\r\n--${boundary}--`,
  ].join("");

  const uploadRes = await fetch(
    fileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`,
    {
      method: fileId ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );
  if (!uploadRes.ok) {
    const err = await uploadRes.json().catch(() => ({}));
    throw new Error(err?.error?.message ?? `Drive upload failed (${uploadRes.status})`);
  }
}

export async function driveDownloadDirect(token: string): Promise<string> {
  const listRes = await fetch(
    "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'pulse-backup.json'&fields=files(id)",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!listRes.ok) throw new Error(`Drive file list failed (${listRes.status})`);
  const { files } = await listRes.json();
  const fileId: string | null = files?.[0]?.id ?? null;
  if (!fileId) throw new Error("No backup found on Drive");

  const downloadRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!downloadRes.ok) throw new Error(`Drive download failed (${downloadRes.status})`);
  return await downloadRes.text();
}

/** Last-modified time of the Drive backup, or null when none exists. */
export async function driveBackupModifiedTime(token: string): Promise<string | null> {
  const res = await fetch(
    "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'pulse-backup.json'&fields=files(id%2CmodifiedTime)",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`Drive file list failed (${res.status})`);
  const { files } = await res.json();
  return files?.[0]?.modifiedTime ?? null;
}
