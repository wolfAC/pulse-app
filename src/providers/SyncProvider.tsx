"use client";

import { useQuery } from "@tanstack/react-query";
import React, { useEffect, useRef } from "react";

import { ToastAction } from "@/components/ui/toast";
import { useDrive } from "@/features/drive/hooks/useDrive";
import {
  driveBackupModifiedTime,
  getElectronDriveToken,
} from "@/features/drive/services/drive-transport";
import { toast } from "@/hooks/use-toast";
import { keys } from "@/lib/query/keys";
import { syncRepo } from "@/repositories/syncRepo";
import { API_BASE } from "@/lib/api";
import { registerAutoBackupHooks } from "@/features/drive/lib/auto-backup";

import { useAuth } from "./AuthProvider";

/** Whether Drive holds a backup newer than this device's last sync. */
async function hasNewerRemoteBackup(uid: string): Promise<boolean> {
  let modifiedTime: string;
  if (window.desktop) {
    // Desktop shells keep Drive tokens in Firestore and talk to Google directly,
    // so the hosted API (different OAuth client, CORS) is not involved.
    const found = await driveBackupModifiedTime(await getElectronDriveToken());
    if (!found) return false;
    modifiedTime = found;
  } else {
    const response = await fetch(`${API_BASE}/api/drive/backup-metadata`);
    if (!response.ok) return false;

    const metadata = await response.json();
    if (!metadata.exists) return false;
    modifiedTime = metadata.modifiedTime;
  }

  const state = await syncRepo.getSyncState(uid);
  // Google Drive modifiedTime is in RFC 3339 format
  return new Date(modifiedTime).getTime() > (state?.lastSyncAt || 0);
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { syncNow, isConnected } = useDrive();
  const uid = user?.id;

  // Registered once, independent of connection/auth state — the hooks
  // themselves check Drive connectivity lazily each time they fire.
  useEffect(() => {
    registerAutoBackupHooks();
  }, []);

  const { data: newerBackup } = useQuery({
    queryKey: [...keys.drive.all, "newerBackup", uid ?? ""],
    queryFn: async () => {
      try {
        return await hasNewerRemoteBackup(uid as string);
      } catch (error) {
        console.error("Startup sync check failed:", error);
        return false;
      }
    },
    enabled: !!uid && isConnected,
    staleTime: Infinity,
  });

  // Prompt once per detected backup, not on every render.
  const promptedFor = useRef<string | null>(null);
  const syncNowRef = useRef(syncNow);
  syncNowRef.current = syncNow;

  useEffect(() => {
    if (!newerBackup || !uid || promptedFor.current === uid) return;
    promptedFor.current = uid;
    toast({
      title: "Backup available",
      description: "A newer backup was found on Google Drive.",
      action: (
        <ToastAction altText="Sync Now" onClick={() => syncNowRef.current(uid)}>
          Sync Now
        </ToastAction>
      ),
    });
  }, [newerBackup, uid]);

  return <>{children}</>;
}
