"use client";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SettingsRow } from "@/features/settings/components/settings-ui";
import { useDrive } from "../hooks/useDrive";
import { useAuth } from "@/providers/AuthProvider";
import { ConflictDialog } from "./conflict-dialog";
import {
  Cloud,
  Loader2,
  ArrowUpCircle,
  ArrowDownCircle,
  RefreshCw,
  Unplug,
} from "lucide-react";

export function DriveConnectionCard() {
  const { user } = useAuth();
  const {
    isConnected,
    connectDrive,
    disconnectDrive,
    isConnecting,
    isDisconnecting,
    isSyncing,
    backupNow,
    restoreNow,
    syncNow,
    activeConflict,
    conflictProgress,
    resolveConflict,
    dismissConflict,
    syncSummary,
  } = useDrive();

  if (!user?.id) return null;

  return (
    <>
      {!isConnected ? (
        <>
          <div className="flex items-center gap-2">
            <div className="size-1.5 rounded-full bg-muted-foreground/40" />
            <span className="text-sm text-muted-foreground">Not connected</span>
          </div>

          <Separator />

          <SettingsRow label="Connect Google Drive" hint="Enable backup and sync across devices">
            <Button size="sm" className="gap-2 shrink-0" onClick={connectDrive} disabled={isConnecting}>
              {isConnecting ? <Loader2 className="size-4 animate-spin" /> : <Cloud className="size-4" />}
              {isConnecting ? "Connecting…" : "Connect"}
            </Button>
          </SettingsRow>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="size-1.5 rounded-full bg-emerald-500" />
            <span className="text-sm text-muted-foreground">Connected to Google Drive</span>
          </div>

          <Separator />

          <SettingsRow label="Backup" hint="Upload current data to Drive">
            <Button
              variant="outline"
              size="sm"
              className="gap-2 shrink-0"
              onClick={() => backupNow(user.id)}
              disabled={isSyncing || isDisconnecting}
            >
              <ArrowUpCircle className="size-3.5" />
              Backup
            </Button>
          </SettingsRow>

          <Separator />

          <SettingsRow label="Restore" hint="Pull the latest backup from Drive">
            <Button
              variant="outline"
              size="sm"
              className="gap-2 shrink-0"
              onClick={() => restoreNow(user.id)}
              disabled={isSyncing || isDisconnecting}
            >
              <ArrowDownCircle className="size-3.5" />
              Restore
            </Button>
          </SettingsRow>

          <Separator />

          <SettingsRow label="Sync" hint="Merge data across all your devices">
            <Button
              size="sm"
              className="gap-2 shrink-0"
              onClick={() => syncNow(user.id)}
              disabled={isSyncing || isDisconnecting}
            >
              {isSyncing ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
              {isSyncing ? "Syncing…" : "Sync Now"}
            </Button>
          </SettingsRow>

          <Separator />

          <SettingsRow label="Disconnect" hint="Remove Google Drive access from this app">
            <Button
              variant="outline"
              size="sm"
              className="gap-2 shrink-0 border-rose-200 text-rose-600 dark:border-rose-800"
              onClick={disconnectDrive}
              disabled={isDisconnecting || isSyncing}
            >
              {isDisconnecting ? <Loader2 className="size-3.5 animate-spin" /> : <Unplug className="size-3.5" />}
              {isDisconnecting ? "Disconnecting…" : "Disconnect"}
            </Button>
          </SettingsRow>

          {syncSummary && (
            <>
              <Separator />
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Last Sync</p>
                {(
                  [
                    ["Inserted", syncSummary.inserted],
                    ["Updated", syncSummary.updated],
                    ["Duplicates removed", syncSummary.duplicatesRemoved],
                    ["Conflicts resolved", syncSummary.conflictsFound],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium tabular-nums">{value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {activeConflict && (
        <ConflictDialog
          conflict={activeConflict}
          conflictProgress={conflictProgress}
          onResolve={(res) => resolveConflict(res, user.id)}
          onClose={dismissConflict}
        />
      )}
    </>
  );
}
