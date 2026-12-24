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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Ring } from "@/components/ui/ring";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useDrive } from "../hooks/useDrive";
import { useAuth } from "@/providers/AuthProvider";
import { ConflictDialog } from "./conflict-dialog";
import {
  Cloud,
  Loader2,
    Check,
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

  const synced = syncSummary !== null;
  const statusBadge = isConnected ? (
    <Badge variant="success" data-cy="drive-status">
      <Check aria-hidden="true" />
      Connected
    </Badge>
  ) : (
    <Badge variant="neutral" data-cy="drive-status">
      Not connected
    </Badge>
  );

  return (
    <>
      <div>
        {/* Rendered inside the Settings "Google Drive" section, which already supplies the card and title. */}
        {!isConnected ? (
          <>
            <p className="text-sm text-muted-foreground">Enable backup and sync across devices.</p>
            <Separator className="my-4" />
            <div className="flex items-center justify-between gap-2 sm:flex-row-reverse">
              <Button onClick={connectDrive} disabled={isConnecting}>
                {isConnecting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Cloud aria-hidden="true" />}
                {isConnecting ? "Connecting…" : "Connect"}
              </Button>
              {statusBadge}
            </div>
          </>
        ) : (
          <>
            <div>
              <div className="flex min-w-0 items-center gap-4">
                <Ring
                  value={synced ? 100 : 0}
                  size={88}
                  strokeWidth={9}
                  label={synced ? "Backup complete" : "Not synced yet in this session"}
                >
                  {synced ? (
                    <Check className="mx-auto size-6 text-success" aria-hidden="true" />
                  ) : (
                    <Cloud className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
                  )}
                </Ring>

                <div className="min-w-0 flex-1">
                  <p className="text-base font-medium">{synced ? "Backed up" : "Ready to sync"}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {isSyncing
                      ? "Syncing…"
                      : synced
                        ? "Last sync completed this session"
                        : "Syncs automatically. Tap sync to run it now"}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <Switch id="drive-auto-sync" checked={autoSync} onCheckedChange={onAutoSyncChange} data-cy="drive-auto-sync" />
                    <Label htmlFor="drive-auto-sync" className="text-sm font-medium">Auto sync</Label>
                  </div>
                </div>
              </div>
            </div>

            {syncSummary && (
              <>
                <Separator className="my-4" />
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

            <Separator className="my-4" />
            <div className="flex items-center justify-between gap-2 sm:flex-row-reverse">
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  onClick={() => syncNow(user.id)}
                  disabled={isSyncing || isDisconnecting}
                  aria-label={isSyncing ? "Syncing" : "Sync now"}
                  title={isSyncing ? "Syncing…" : "Sync now"}
                  data-cy="drive-sync-button"
                >
                  {isSyncing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      size="icon"
                      variant="destructive"
                      disabled={isDisconnecting || isSyncing}
                      aria-label={isDisconnecting ? "Disconnecting" : "Disconnect"}
                      title={isDisconnecting ? "Disconnecting…" : "Disconnect"}
                      data-cy="drive-disconnect-button"
                    >
                      {isDisconnecting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Unplug aria-hidden="true" />}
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
              </div>
              {statusBadge}
            </div>
          </>
        )}
      </div>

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
