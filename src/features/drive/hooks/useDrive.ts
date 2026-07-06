"use client";

import { typedDb } from "@/db/dexie";
import { syncRepo } from "@/repositories/syncRepo";
import { SyncableEntity } from "@/src/db/base/syncable";
import { useAuth } from "@/src/providers/AuthProvider";
import { useEffect, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { driveService } from "../services/drive.service";
import { API_BASE } from "@/lib/api";
import { electronFetch } from "@/lib/electron-fetch";
import { generateCodeVerifier, generateCodeChallenge } from "@/lib/pkce";
import { DriveToken } from "../types";
import { BackupData, BackupFile, backupWorker } from "../workers/backup.worker";
import { importWorker } from "../workers/import.worker";
import { SyncConflict, SyncResult, syncWorker } from "../workers/sync.worker";
import { FieldChoices } from "../types";

declare global {
  interface Window {
    pendingSyncResult?: SyncResult;
  }
}

// --- Electron-only Drive helpers (bypass the Vercel proxy) ---
// Electron stores tokens directly in Firestore; these helpers read them back
// and call Google Drive's REST API directly, the same way connect does.

interface ElectronDriveIntegration {
  accessToken: string;
  refreshToken: string;
  expiry: number;
  connected: boolean;
}

async function getElectronDriveToken(forceRefresh = false): Promise<string> {
  const { auth, db } = await import("@/lib/firebase/firebase");
  const { doc, getDoc, updateDoc } = await import("firebase/firestore");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("User must be signed in");

  const snap = await getDoc(doc(db, "users", uid, "integrations", "googleDrive"));
  if (!snap.exists()) throw new Error("Drive not connected");
  const data = snap.data() as ElectronDriveIntegration;
  if (!data.connected) throw new Error("Drive not connected");

  if (forceRefresh || data.expiry - Date.now() < 60_000) {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP;
    const clientSecret = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP;
    if (!clientId || !clientSecret) throw new Error("Desktop OAuth client not configured");
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: data.refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error_description ?? `Token refresh failed (${res.status})`);
    }
    const { access_token, expires_in } = await res.json();
    await updateDoc(doc(db, "users", uid, "integrations", "googleDrive"), {
      accessToken: access_token,
      expiry: Date.now() + expires_in * 1000,
      updatedAt: Date.now(),
    });
    return access_token;
  }

  return data.accessToken;
}

async function driveUploadDirect(token: string, content: string): Promise<void> {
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

async function driveDownloadDirect(token: string): Promise<string> {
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

export function useDrive() {
  const { currentEmail } = useAuth();
  const [driveToken, setDriveToken] = useState<DriveToken | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [activeConflict, setActiveConflict] = useState<SyncConflict | null>(
    null,
  );
  const [syncSummary, setSyncSummary] = useState<SyncResult["summary"] | null>(
    null,
  );

  // In Electron the tokens are stored directly in Firestore (bypasses Vercel),
  // so connection state must also be read from Firestore — not the Vercel API.
  const checkConnectionElectron = async (): Promise<boolean> => {
    const { auth, db } = await import("@/lib/firebase/firebase");
    const { doc, getDoc } = await import("firebase/firestore");
    const uid = auth.currentUser?.uid;
    if (!uid) return false;
    const snap = await getDoc(doc(db, "users", uid, "integrations", "googleDrive"));
    const data = snap.data() as { connected?: boolean } | undefined;
    return snap.exists() && data?.connected === true;
  };

  useEffect(() => {
    async function init() {
      if (!currentEmail) return;
      try {
        const isElectron = typeof window !== "undefined" && !!window.desktop;
        const connected = isElectron
          ? await checkConnectionElectron()
          : await driveService.checkConnection();
        setIsConnected(connected);
      } catch (error) {
        if ((error as Error).message !== "User must be signed in") {
          console.error("Failed to initialize drive connection:", error);
        }
      }
    }
    init();
  }, [currentEmail]);

  // Electron-specific OAuth flow: PKCE loopback via desktop client.
  // Returns a Promise so `connectDrive` can await it and keep `setIsConnecting`
  // lifecycle consistent via the outer try/finally.
  const connectDriveElectron = (): Promise<void> => {
    return new Promise(async (resolve, reject) => {
      const desktop = window.desktop!;
      const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP;
      const clientSecret = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP;
      if (!clientId || !clientSecret) {
        reject(new Error("Desktop OAuth client is not configured"));
        return;
      }

      let port: number;
      try {
        port = await desktop.startOAuthServer();
      } catch (err) {
        reject(new Error("Failed to start local OAuth server"));
        return;
      }

      const redirectUri = `http://127.0.0.1:${port}`;
      const codeVerifier = await generateCodeVerifier();
      const codeChallenge = await generateCodeChallenge(codeVerifier);

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "https://www.googleapis.com/auth/drive.appdata",
        access_type: "offline",
        prompt: "consent",
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
      });

      await desktop.openAuthPopup(
        `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
        "Connect Google Drive",
      );

      const timer = setTimeout(async () => {
        await desktop.stopOAuthServer().catch(() => {});
        reject(new Error("Drive connection timed out. Please try again."));
      }, 5 * 60 * 1000);

      desktop.onOAuthCallback(async (relativeUrl: string) => {
        clearTimeout(timer);
        try {
          const parsed = new URL(relativeUrl, redirectUri);
          const error = parsed.searchParams.get("error");
          const code = parsed.searchParams.get("code");

          if (error) throw new Error(`Google Drive auth error: ${error}`);
          if (!code) throw new Error("No authorization code received");

          const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              code,
              client_id: clientId,
              client_secret: clientSecret,
              redirect_uri: redirectUri,
              grant_type: "authorization_code",
              code_verifier: codeVerifier,
            }),
          });

          if (!tokenRes.ok) {
            const err = await tokenRes.json().catch(() => ({}));
            throw new Error(err.error_description ?? "Token exchange failed");
          }

          const { access_token, refresh_token, expires_in } = await tokenRes.json();
          if (!refresh_token) {
            throw new Error(
              "No refresh token returned. If you previously connected Drive, disconnect it from your Google account at myaccount.google.com/permissions and try again.",
            );
          }

          // Write Drive integration directly to Firestore from the Electron
          // client. This bypasses the Vercel API entirely — the feature is
          // already UI-gated to premium users and Firestore rules allow the
          // owner to write to users/{uid}/integrations/** (see firestore.rules).
          const { auth, db } = await import("@/lib/firebase/firebase");
          const { doc, setDoc } = await import("firebase/firestore");
          const uid = auth.currentUser?.uid;
          if (!uid) throw new Error("User must be signed in");
          await setDoc(
            doc(db, "users", uid, "integrations", "googleDrive"),
            {
              accessToken: access_token,
              refreshToken: refresh_token,
              expiry: Date.now() + expires_in * 1000,
              connected: true,
              updatedAt: Date.now(),
            },
            { merge: true },
          );

          setIsConnected(true);
          toast({ title: "Drive connected", description: "Google Drive connected successfully!" });
          resolve();
        } catch (err) {
          reject(err);
        } finally {
          await desktop.stopOAuthServer().catch(() => {});
        }
      });
    });
  };

  // Web / TWA: opens a small popup window so the user never navigates away.
  // The callback page detects window.opener and sends postMessage + closes itself.
  // Falls back to full-page navigation if the browser blocks the popup.
  const connectDriveWeb = (): Promise<void> =>
    new Promise(async (resolve, reject) => {
      let url: string;
      try {
        url = await driveService.getAuthUrl();
      } catch (err) {
        reject(err);
        return;
      }

      const pw = 500, ph = 650;
      const left = Math.round((screen.width - pw) / 2);
      const top = Math.round((screen.height - ph) / 2);
      const popup = window.open(
        url,
        "driveOAuth",
        `popup,width=${pw},height=${ph},left=${left},top=${top}`,
      );

      if (!popup) {
        window.location.href = url;
        resolve();
        return;
      }

      const timer = setTimeout(() => {
        popup.close();
        reject(new Error("Drive connection timed out. Please try again."));
      }, 5 * 60 * 1000);

      const handleMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        clearTimeout(timer);
        clearInterval(pollInterval);
        window.removeEventListener("message", handleMessage);
        if (event.data?.type === "drive-oauth-complete") {
          setIsConnected(true);
          toast({ title: "Drive connected", description: "Google Drive connected successfully!" });
          resolve();
        } else if (event.data?.type === "drive-oauth-error") {
          reject(new Error(event.data.error ?? "Drive connection failed"));
        }
      };
      window.addEventListener("message", handleMessage);

      const pollInterval = setInterval(() => {
        if (popup.closed) {
          clearInterval(pollInterval);
          clearTimeout(timer);
          window.removeEventListener("message", handleMessage);
          reject(new Error("Drive connection cancelled"));
        }
      }, 500);
    });

  const connectDrive = async () => {
    setIsConnecting(true);
    try {
      if (typeof window !== "undefined" && typeof window.desktop?.startOAuthServer === "function") {
        // Electron: PKCE loopback + in-app BrowserWindow popup.
        await connectDriveElectron();
      } else {
        // Web / TWA: popup window — callback page posts back via postMessage.
        await connectDriveWeb();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to connect Drive";
      console.error("Drive connection failed:", error);
      if (message === "User must be signed in") {
        toast({
          variant: "destructive",
          title: "Google sign-in required",
          description: "Sign in with your Google account to enable Drive Sync.",
        });
      } else if (message !== "Drive connection cancelled") {
        toast({ variant: "destructive", title: "Drive connection failed", description: message });
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectDrive = async () => {
    setIsDisconnecting(true);
    try {
      if (window.desktop) {
        // Electron: revoke + delete Firestore doc directly
        const { auth, db } = await import("@/lib/firebase/firebase");
        const { doc, deleteDoc } = await import("firebase/firestore");
        const uid = auth.currentUser?.uid;
        if (!uid) throw new Error("User must be signed in");
        try {
          const token = await getElectronDriveToken();
          await fetch(`https://oauth2.googleapis.com/revoke?token=${token}`, { method: "POST" });
        } catch {
          // Revoke is best-effort; proceed to delete the Firestore doc either way
        }
        await deleteDoc(doc(db, "users", uid, "integrations", "googleDrive"));
      } else {
        await driveService.revokeToken();
      }
      setDriveToken(null);
      setIsConnected(false);
      toast({ title: "Drive disconnected", description: "Google Drive disconnected." });
    } catch (error) {
      console.error("Drive disconnection failed:", error);
      toast({ variant: "destructive", title: "Error", description: error instanceof Error ? error.message : "Failed to disconnect Drive" });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const ensureValidToken = async () => {
    try {
      const tokens = await driveService.getAccessToken();
      setDriveToken(tokens);
      return tokens.accessToken;
    } catch (error) {
      setIsConnected(false);
      setDriveToken(null);
      throw error;
    }
  };

  const backupNow = async (uid: string) => {
    try {
      setIsSyncing(true);
      const deviceId = await syncRepo.getDeviceId();
      const state = await syncRepo.getSyncState(uid);
      const lastSyncAt = state?.lastSyncAt || 0;
      const backup = await backupWorker.createBackup(deviceId, lastSyncAt);
      const content = JSON.stringify(backup);

      if (window.desktop) {
        let token = await getElectronDriveToken();
        try {
          await driveUploadDirect(token, content);
        } catch (err) {
          if (err instanceof Error && /401|403|invalid.?token|auth/i.test(err.message)) {
            token = await getElectronDriveToken(true);
            await driveUploadDirect(token, content);
          } else throw err;
        }
      } else {
        const authToken = await driveService.getAuthToken();
        const response = await electronFetch(`${API_BASE}/api/drive/upload-backup`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${authToken}` },
          body: JSON.stringify({ content }),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error ?? `Upload failed (${response.status})`);
        }
      }

      await syncRepo.updateSyncState(uid, { lastSyncAt: Date.now() });
      toast({ title: "Backup complete", description: "Backup uploaded successfully to Google Drive!" });
    } catch (error) {
      console.error("Backup failed:", error);
      toast({ variant: "destructive", title: "Backup failed", description: error instanceof Error ? error.message : "Backup failed" });
    } finally {
      setIsSyncing(false);
    }
  };

  const restoreNow = async (uid: string) => {
    try {
      setIsSyncing(true);
      let content: string;
      if (window.desktop) {
        let token = await getElectronDriveToken();
        try {
          content = await driveDownloadDirect(token);
        } catch (err) {
          if (err instanceof Error && /401|403|invalid.?token|auth/i.test(err.message)) {
            token = await getElectronDriveToken(true);
            content = await driveDownloadDirect(token);
          } else throw err;
        }
      } else {
        const authToken = await driveService.getAuthToken();
        const response = await electronFetch(`${API_BASE}/api/drive/download-backup`, {
          headers: { "Authorization": `Bearer ${authToken}` },
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error ?? `Download failed (${response.status})`);
        }
        ({ content } = await response.json());
      }
      const backup: BackupFile = JSON.parse(content);

      const result = await importWorker.restoreBackup(backup);
      await syncRepo.updateSyncState(uid, {
        lastSyncAt: backup.metadata.lastSyncAt,
      });

      toast({ title: "Restore complete", description: `Restored ${result.count} records from Drive backup!` });
    } catch (error) {
      console.error("Restore failed:", error);
      toast({ variant: "destructive", title: "Restore failed", description: error instanceof Error ? error.message : "Restore failed" });
    } finally {
      setIsSyncing(false);
    }
  };

  const syncNow = async (uid: string) => {
    try {
      setIsSyncing(true);
      const state = await syncRepo.getSyncState(uid);
      const lastSyncAt = state?.lastSyncAt || 0;
      const deviceId = await syncRepo.getDeviceId();

      // 1. Get remote data
      let remoteContent: string;
      if (window.desktop) {
        let token = await getElectronDriveToken();
        try {
          remoteContent = await driveDownloadDirect(token);
        } catch (err) {
          if (err instanceof Error && /401|403|invalid.?token|auth/i.test(err.message)) {
            token = await getElectronDriveToken(true);
            remoteContent = await driveDownloadDirect(token);
          } else throw err;
        }
      } else {
        const authToken = await driveService.getAuthToken();
        const response = await electronFetch(`${API_BASE}/api/drive/download-backup`, {
          headers: { "Authorization": `Bearer ${authToken}` },
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error ?? `Download failed (${response.status})`);
        }
        ({ content: remoteContent } = await response.json());
      }
      const remoteBackup: BackupFile = JSON.parse(remoteContent);
      const remoteData = remoteBackup.data;

      // 2. Get local data
      const localBackup = await backupWorker.createBackup(deviceId, lastSyncAt);
      const localData = localBackup.data;

      // 3. Run merge algorithm
      const result = await syncWorker.mergeSync(
        localData,
        remoteData,
        lastSyncAt,
      );

      if (result.conflicts.length > 0) {
        setActiveConflict(result.conflicts[0]);
        window.pendingSyncResult = result;
        return;
      }

      await applySyncResult(result, uid);
      toast({ title: "Sync complete", description: "Sync completed successfully!" });
    } catch (error) {
      console.error("Sync failed:", error);
      toast({ variant: "destructive", title: "Sync failed", description: error instanceof Error ? error.message : "Sync failed" });
    } finally {
      setIsSyncing(false);
    }
  };

  const resolveConflict = async (
    resolution: "local" | "remote" | "merge",
    uid: string,
    fieldChoices?: FieldChoices,
  ) => {
    const result = window.pendingSyncResult;
    if (!result) return;

    const conflict = activeConflict;
    if (!conflict) return;

    const entity = result.mergedData[
      conflict.entityType as keyof BackupData
    ] as SyncableEntity[];
    const record = entity.find((r) => r.id === conflict.entityId);

    if (record) {
      if (resolution === "local") Object.assign(record, conflict.local);
      else if (resolution === "remote") Object.assign(record, conflict.remote);
      else {
        // Real per-field merge: start from remote (the prior default for
        // every field) and overlay only the fields the user explicitly
        // chose to keep local, instead of always letting remote win.
        const merged = { ...conflict.remote } as Record<string, unknown>;
        Object.entries(fieldChoices ?? {}).forEach(([field, source]) => {
          if (source === "local") {
            merged[field] = (conflict.local as Record<string, unknown>)[field];
          }
        });
        Object.assign(record, merged);
      }
    }

    setActiveConflict(null);
    const nextConflict = result.conflicts.find((c) => c !== conflict);

    if (nextConflict) {
      setActiveConflict(nextConflict);
    } else {
      await applySyncResult(result, uid);
      toast({ title: "Sync complete", description: "All conflicts resolved. Sync completed!" });
    }
  };

  // Called when the conflict dialog is dismissed without an explicit resolution
  // (e.g. the user navigates away). Clears the pending conflict state so the
  // dialog isn't stuck unable to reopen, and makes clear the sync did not
  // finish — any conflicts already resolved earlier in a multi-conflict batch
  // are discarded along with the rest of `pendingSyncResult`.
  const dismissConflict = () => {
    setActiveConflict(null);
    window.pendingSyncResult = undefined;
    toast({
      variant: "destructive",
      title: "Sync left unresolved",
      description: "The conflict wasn't resolved, so this sync was skipped. Tap Sync Now to try again.",
    });
  };

  const applySyncResult = async (result: SyncResult, uid: string) => {
    const { mergedData } = result;

    await typedDb.transaction(
      "rw",
      [
        typedDb.goals,
        typedDb.reviews,
        typedDb.healthEntries,
        typedDb.healthWorkouts,
        typedDb.transactions,
        typedDb.budgets,
        typedDb.savingsGoals,
        typedDb.events,
        typedDb.notifications,
      ],
      async () => {
        await typedDb.goals.bulkPut(mergedData.goals);
        await typedDb.reviews.bulkPut(mergedData.reviews);
        await typedDb.healthEntries.bulkPut(mergedData.healthEntries);
        await typedDb.healthWorkouts.bulkPut(mergedData.healthWorkouts);
        await typedDb.transactions.bulkPut(mergedData.transactions);
        await typedDb.budgets.bulkPut(mergedData.budgets);
        await typedDb.savingsGoals.bulkPut(mergedData.savingsGoals);
        await typedDb.events.bulkPut(mergedData.events);
        await typedDb.notifications.bulkPut(mergedData.notifications);
      },
    );

    const deviceId = await syncRepo.getDeviceId();
    const state = await syncRepo.getSyncState(uid);
    const finalBackup = await backupWorker.createBackup(
      deviceId,
      state?.lastSyncAt || 0,
    );

    if (window.desktop) {
      let token = await getElectronDriveToken();
      try {
        await driveUploadDirect(token, JSON.stringify(finalBackup));
      } catch (err) {
        if (err instanceof Error && /401|403|invalid.?token|auth/i.test(err.message)) {
          token = await getElectronDriveToken(true);
          await driveUploadDirect(token, JSON.stringify(finalBackup));
        } else throw err;
      }
    } else {
      const authToken = await driveService.getAuthToken();
      await electronFetch(`${API_BASE}/api/drive/upload-backup`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${authToken}` },
        body: JSON.stringify({ content: JSON.stringify(finalBackup) }),
      });
    }

    await syncRepo.updateSyncState(uid, { lastSyncAt: Date.now() });
    setSyncSummary(result.summary);
  };

  // Derived "N of M" progress for the conflict-resolution queue. Both
  // activeConflict and window.pendingSyncResult.conflicts are already
  // tracked above; this just reads their current position/length so the
  // dialog can show progress without any extra state.
  const conflictProgress =
    activeConflict && window.pendingSyncResult
      ? {
          current:
            window.pendingSyncResult.conflicts.findIndex(
              (c) => c === activeConflict,
            ) + 1,
          total: window.pendingSyncResult.conflicts.length,
        }
      : null;

  return {
    driveToken,
    isConnecting,
    isConnected,
    isSyncing,
    isDisconnecting,
    activeConflict,
    setActiveConflict,
    conflictProgress,
    syncSummary,
    setSyncSummary,
    connectDrive,
    disconnectDrive,
    ensureValidToken,
    backupNow,
    restoreNow,
    syncNow,
    resolveConflict,
    dismissConflict,
  };
}
