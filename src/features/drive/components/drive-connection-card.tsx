"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { SettingsRow } from "@/features/settings/components/settings-ui";
import { useDrive } from "../hooks/useDrive";
import { useAuth } from "@/providers/AuthProvider";
import { ConflictDialog } from "./conflict-dialog";
import {
  Cloud,
  Loader2,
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
    restoreNow,
    syncNow,
    activeConflict,
    conflictProgress,
    resolveConflict,
    dismissConflict,
    syncSummary,
  } = useDrive();

  const autoSync = usePrefs((p) => p.driveAutoSync).data ?? true;
  const updatePrefs = useUpdatePrefs();
  const onAutoSyncChange = (next: boolean) =>
    updatePrefs.mutate(
      { driveAutoSync: next },
      {
        onSuccess: () =>
          toast({
            title: next ? "Auto sync on" : "Auto sync off",
            description: next
              ? "Changes are backed up to Google Drive automatically."
              : "Changes are only backed up when you tap Sync Now.",
          }),
        onError: () => toast({ variant: "destructive", title: "Couldn't save the setting" }),
      },
    );

  if (!user?.id) return null;

  return (
    <>
      {!isConnected ? (
        <>
          <div className="flex items-center gap-2">
            <div className="size-2 rounded-full bg-muted-foreground/40" aria-hidden="true" />
            <span className="text-sm text-muted-foreground">Not connected</span>
          </div>

          <Separator />

          <SettingsRow label="Connect Google Drive" hint="Enable backup and sync across devices">
            <Button size="sm" className="gap-2 shrink-0" onClick={connectDrive} disabled={isConnecting}>
              {isConnecting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Cloud className="size-4" aria-hidden="true" />}
              {isConnecting ? "Connecting…" : "Connect"}
            </Button>
          </SettingsRow>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="size-2 rounded-full bg-success" aria-hidden="true" />
            <span className="text-sm text-muted-foreground">Connected to Google Drive</span>
          </div>

          <Separator />

          <SettingsRow
            label="Auto sync"
            hint="Back up to Drive automatically a few seconds after you make changes"
            controlId="drive-auto-sync"
          >
            <Switch id="drive-auto-sync" checked={autoSync} onCheckedChange={onAutoSyncChange} data-cy="drive-auto-sync" />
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
              <ArrowDownCircle className="size-3.5" aria-hidden="true" />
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
              {isSyncing ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-3.5" aria-hidden="true" />}
              {isSyncing ? "Syncing…" : "Sync Now"}
            </Button>
          </SettingsRow>

          <Separator />

          <SettingsRow label="Disconnect" hint="Remove Google Drive access from this app">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 shrink-0 border-destructive/40 text-destructive"
                  disabled={isDisconnecting || isSyncing}
                >
                  {isDisconnecting ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Unplug className="size-3.5" aria-hidden="true" />}
                  {isDisconnecting ? "Disconnecting…" : "Disconnect"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Disconnect Google Drive?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This app will no longer back up or sync your data to Google
                    Drive until you reconnect. Data already stored on this
                    device is unaffected.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-row justify-end">
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={disconnectDrive}
                  >
                    Disconnect
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </SettingsRow>

          {syncSummary && (
            <>
              <Separator />
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Last Sync</p>
                {(
                  [
                    ["Inserted", syncSummary.inserted],
                    ["Updated", syncSummary.updated],
                    ["Duplicates removed", syncSummary.duplicatesRemoved],
                    ["Conflicts resolved", syncSummary.conflictsFound],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="flex justify-between text-sm">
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
          key={activeConflict.entityId}
          conflict={activeConflict}
          conflictProgress={conflictProgress}
          onResolve={(res, fieldChoices) => resolveConflict(res, user.id, fieldChoices)}
          onClose={dismissConflict}
        />
      )}
    </>
  );
}
