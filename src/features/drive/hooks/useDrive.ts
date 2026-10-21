"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { syncRepo } from "@/repositories/syncRepo";
import { SyncableEntity } from "@/src/db/base/syncable";
import { useAuth } from "@/src/providers/AuthProvider";
import { useState } from "react";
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
import { performBackup } from "../services/backup.service";
import {
  driveDownloadDirect,
  driveUploadDirect,
  getElectronDriveToken,
} from "../services/drive-transport";

/** Returned by the sync mutation when conflicts need user resolution first. */
const CONFLICT = "conflict" as const;

declare global {
  interface Window {
    pendingSyncResult?: SyncResult;
  }
}

export function useDrive() {
  const { currentEmail } = useAuth();
  const [driveToken, setDriveToken] = useState<DriveToken | null>(null);
  const queryClient = useQueryClient();
  const [isConnecting, setIsConnecting] = useState(false);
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

  const statusKey = keys.drive.status(currentEmail ?? "");
  const { data: isConnected = false } = useQuery({
    queryKey: statusKey,
    queryFn: async () => {
      try {
        const isElectron = typeof window !== "undefined" && !!window.desktop;
        return isElectron
          ? await checkConnectionElectron()
          : await driveService.checkConnection();
      } catch (error) {
        // Avoid logging "User must be signed in" during the brief window where auth is hydrating.
        if ((error as Error).message !== "User must be signed in") {
          console.error("Failed to initialize drive connection:", error);
        }
        return false;
      }
    },
    enabled: !!currentEmail,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const setConnected = (connected: boolean) => queryClient.setQueryData(statusKey, connected);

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

          setConnected(true);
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
          setConnected(true);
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

  const disconnectMutation = useMutation({
    mutationFn: async () => {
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
    },
    onSuccess: () => {
      setDriveToken(null);
      setConnected(false);
    },
  });

  const disconnectDrive = async () => {
    try {
      await disconnectMutation.mutateAsync();
      toast({ title: "Drive disconnected", description: "Google Drive disconnected." });
    } catch (error) {
      console.error("Drive disconnection failed:", error);
      toast({ variant: "destructive", title: "Error", description: error instanceof Error ? error.message : "Failed to disconnect Drive" });
    }
  };

  const ensureValidToken = async () => {
    try {
      const tokens = await driveService.getAccessToken();
      setDriveToken(tokens);
      return tokens.accessToken;
    } catch (error) {
      setConnected(false);
      setDriveToken(null);
      throw error;
    }
  };

  const backupMutation = useMutation({
    mutationFn: (uid: string) => performBackup(uid),
  });

  const backupNow = async (uid: string) => {
    try {
      await backupMutation.mutateAsync(uid);
      toast({ title: "Backup complete", description: "Backup uploaded successfully to Google Drive!" });
    } catch (error) {
      console.error("Backup failed:", error);
      toast({ variant: "destructive", title: "Backup failed", description: error instanceof Error ? error.message : "Backup failed" });
    }
  };

  const restoreMutation = useMutation({
    mutationFn: async (uid: string) => {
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
      return result;
    },
  });

  const restoreNow = async (uid: string) => {
    try {
      const result = await restoreMutation.mutateAsync(uid);
      toast({ title: "Restore complete", description: `Restored ${result.count} records from Drive backup!` });
    } catch (error) {
      console.error("Restore failed:", error);
      toast({ variant: "destructive", title: "Restore failed", description: error instanceof Error ? error.message : "Restore failed" });
    }
  };

  const syncMutation = useMutation({
    mutationFn: async (uid: string) => {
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
        return CONFLICT;
      }

      await applySyncResult(result, uid);
    },
  });

  const syncNow = async (uid: string) => {
    try {
      const result = await syncMutation.mutateAsync(uid);
      if (result === CONFLICT) return;
      toast({ title: "Sync complete", description: "Sync completed successfully!" });
    } catch (error) {
      console.error("Sync failed:", error);
      toast({ variant: "destructive", title: "Sync failed", description: error instanceof Error ? error.message : "Sync failed" });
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

    await syncRepo.applyMergedData(mergedData);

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
    isSyncing: backupMutation.isPending || restoreMutation.isPending || syncMutation.isPending,
    isDisconnecting: disconnectMutation.isPending,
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
