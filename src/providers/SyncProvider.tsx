"use client";

import React, { useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { useDrive } from "@/features/drive/hooks/useDrive";
import { toast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { syncRepo } from "@/repositories/syncRepo";
import { API_BASE } from "@/lib/api";

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { syncNow, isConnected } = useDrive();

  useEffect(() => {
    async function checkRemoteBackup() {
      if (!user?.id || !isConnected) return;

      try {
        const response = await fetch(`${API_BASE}/api/drive/backup-metadata`);
        if (!response.ok) return;

        const metadata = await response.json();
        if (!metadata.exists) return;

        const state = await syncRepo.getSyncState(user.id);
        const lastSyncAt = state?.lastSyncAt || 0;

        // Google Drive modifiedTime is in RFC 3339 format
        const remoteModifiedAt = new Date(metadata.modifiedTime).getTime();

        if (remoteModifiedAt > lastSyncAt) {
          toast({
            title: "Backup available",
            description: "A newer backup was found on Google Drive.",
            action: (
              <ToastAction altText="Sync Now" onClick={() => syncNow(user.id)}>
                Sync Now
              </ToastAction>
            ),
          });
        }
      } catch (error) {
        console.error("Startup sync check failed:", error);
      }
    }

    checkRemoteBackup();
  }, [user, isConnected, syncNow]);

  return <>{children}</>;
}
