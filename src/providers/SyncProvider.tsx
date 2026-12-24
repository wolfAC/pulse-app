"use client";

import { useQueryClient } from "@tanstack/react-query";
import React, { useCallback, useEffect, useRef } from "react";

import { useDrive } from "@/features/drive/hooks/useDrive";
import { registerAutoBackupHooks } from "@/features/drive/lib/auto-backup";
import {
  getDeviceLastSync,
  remoteModifiedAt,
  runDriveSync,
} from "@/features/drive/services/drive-sync.service";
import { toast } from "@/hooks/use-toast";
import { prefsRepo } from "@/repositories/prefsRepo";
import { localDataKeys } from "@/lib/query/keys";

import { useAuth } from "./AuthProvider";

/** How often an open app asks Drive whether another device has written a newer backup. */
const CHECK_EVERY_MS = 15 * 60 * 1000;
/** Coming back to the app re-checks when the last check is older than this. */
const RECHECK_ON_FOCUS_MS = 5 * 60 * 1000;

/** Offline, signed out, not connected or not premium: nothing to report, the next check tries again. */
const QUIET = /network|fetch|offline|timed? ?out|premium|not connected|must be signed in|reconnect/i;

/**
 * Keeps this device in step with Google Drive without the person doing anything: a sync right after
 * sign-in (this is what brings a new device its data), then a cheap "is there a newer backup?" check
 * every 15 minutes and whenever the app returns to the foreground.
 */
export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { isConnected } = useDrive();
  const queryClient = useQueryClient();
  const uid = user?.id;
  const lastCheckRef = useRef(0);

  // Registered once, independent of connection/auth state — the hooks
  // themselves check Drive connectivity lazily each time they fire.
  useEffect(() => {
    registerAutoBackupHooks();
  }, []);

  const sync = useCallback(
    async (force: boolean) => {
      if (!uid) return;
      lastCheckRef.current = Date.now();
      // "Auto sync" off in the Drive card means only the Sync button talks to Drive.
      if (!(await prefsRepo.getPrefs()).driveAutoSync) return;
      try {
        if (!force) {
          const remote = await remoteModifiedAt();
          if (!remote || remote <= (await getDeviceLastSync())) return;
        }
        const outcome = await runDriveSync(uid);
        if (outcome.pulled) {
          await Promise.all(localDataKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
          const { inserted, updated } = outcome.summary;
          if (inserted + updated > 0) {
            toast({ title: "Synced from Google Drive", description: `${inserted + updated} records brought up to date on this device.` });
          }
        }
      } catch (error) {
        console.error("Drive sync failed:", error);
        const message = error instanceof Error ? error.message : "";
        if (QUIET.test(message)) return;
        toast({ variant: "destructive", title: "Google Drive sync failed", description: message || "We'll try again shortly." });
      }
    },
    [uid, queryClient],
  );

  // Signed in and connected: sync now, then keep checking.
  useEffect(() => {
    if (!uid || !isConnected) return;
    void sync(true);
    const timer = setInterval(() => void sync(false), CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastCheckRef.current > RECHECK_ON_FOCUS_MS) {
        void sync(false);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [uid, isConnected, sync]);

  return <>{children}</>;
}
