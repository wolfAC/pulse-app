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

declare global {
  interface Window {
    pendingSyncResult?: SyncResult;
  }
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

  useEffect(() => {
    async function init() {
      if (!currentEmail) return;
      try {
        const connected = await driveService.checkConnection();
        setIsConnected(connected);
      } catch (error) {
        // Only log errors if we are actually attempting a connection.
        // Avoid logging "User must be signed in" during the brief window
        // where auth is still hydrating.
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

      await desktop.openExternal(
        `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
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

          const authToken = await driveService.getAuthToken();
          const storeRes = await electronFetch(`${API_BASE}/api/drive/store-integration`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              accessToken: access_token,
              refreshToken: refresh_token,
              expiry: Date.now() + expires_in * 1000,
            }),
          });

          if (!storeRes.ok) {
            const data = await storeRes.json().catch(() => ({}));
            throw new Error(data.error || `Failed to store tokens (HTTP ${storeRes.status})`);
          }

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

  const connectDrive = async () => {
    setIsConnecting(true);
    try {
      if (typeof window !== "undefined" && typeof window.desktop?.startOAuthServer === "function") {
        // Electron: PKCE loopback flow — system browser + desktop OAuth client.
        // Handles code exchange and Firestore storage directly without the Vercel
        // callback page.
        await connectDriveElectron();
      } else {
        // Web / TWA: server-generated URL, Vercel callback page handles exchange.
        const url = await driveService.getAuthUrl();
        window.location.href = url;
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
      } else {
        toast({ variant: "destructive", title: "Drive connection failed", description: message });
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectDrive = async () => {
    setIsDisconnecting(true);
    try {
      await driveService.revokeToken();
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

      const authToken = await driveService.getAuthToken();
      const response = await electronFetch(`${API_BASE}/api/drive/upload-backup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${authToken}`,
        },
        body: JSON.stringify({ content }),
      });

      if (!response.ok) throw new Error("Failed to upload backup to Drive");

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
      const authToken = await driveService.getAuthToken();
      const response = await electronFetch(`${API_BASE}/api/drive/download-backup`, {
        headers: { "Authorization": `Bearer ${authToken}` },
      });

      if (!response.ok) throw new Error("Failed to download backup");
      const { content } = await response.json();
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
      const authToken = await driveService.getAuthToken();
      const response = await electronFetch(`${API_BASE}/api/drive/download-backup`, {
        headers: { "Authorization": `Bearer ${authToken}` },
      });
      if (!response.ok) throw new Error("Failed to download remote backup");
      const { content } = await response.json();
      const remoteBackup: BackupFile = JSON.parse(content);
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
        Object.assign(record, { ...conflict.local, ...conflict.remote });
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

    const authToken = await driveService.getAuthToken();
    await electronFetch(`${API_BASE}/api/drive/upload-backup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${authToken}`,
      },
      body: JSON.stringify({ content: JSON.stringify(finalBackup) }),
    });

    await syncRepo.updateSyncState(uid, { lastSyncAt: Date.now() });
    setSyncSummary(result.summary);
  };

  return {
    driveToken,
    isConnecting,
    isConnected,
    isSyncing,
    isDisconnecting,
    activeConflict,
    setActiveConflict,
    syncSummary,
    setSyncSummary,
    connectDrive,
    disconnectDrive,
    ensureValidToken,
    backupNow,
    restoreNow,
    syncNow,
    resolveConflict,
  };
}
