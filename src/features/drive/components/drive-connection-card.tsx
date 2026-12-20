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
  ArrowDownCircle,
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

  const synced = syncSummary !== null;

  return (
    <>
      <div className="card-tint rounded-3xl border bg-card p-5 text-card-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-medium">
            <Cloud className="size-4 text-muted-foreground" aria-hidden="true" />
            Google Drive
          </h3>
          {isConnected ? (
            <Badge variant="success" data-cy="drive-status">
              <Check aria-hidden="true" />
              Connected
            </Badge>
          ) : (
            <Badge variant="neutral" data-cy="drive-status">
              Not connected
            </Badge>
          )}
        </div>

        {!isConnected ? (
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">
              Enable backup and sync across devices.
            </p>
            <Button className="ml-auto" onClick={connectDrive} disabled={isConnecting}>
              {isConnecting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Cloud aria-hidden="true" />}
              {isConnecting ? "Connecting…" : "Connect"}
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-4">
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

              <div className="min-w-0 flex-1 basis-40">
                <p className="text-base font-medium">{synced ? "Backed up" : "Ready to sync"}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {isSyncing
                    ? "Syncing…"
                    : synced
                      ? "Last sync completed this session"
                      : "Tap Sync now to back up your data"}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <Switch id="drive-auto-sync" checked={autoSync} onCheckedChange={onAutoSyncChange} data-cy="drive-auto-sync" />
                  <Label htmlFor="drive-auto-sync" className="text-sm font-medium">Auto sync</Label>
                </div>
              </div>

              <div className="ml-auto flex flex-col gap-2">
                <Button onClick={() => syncNow(user.id)} disabled={isSyncing || isDisconnecting}>
                  {isSyncing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
                  {isSyncing ? "Syncing…" : "Sync now"}
                </Button>
                <Button variant="outline" onClick={() => restoreNow(user.id)} disabled={isSyncing || isDisconnecting}>
                  <ArrowDownCircle aria-hidden="true" />
                  Restore
                </Button>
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
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={isDisconnecting || isSyncing}
                >
                  {isDisconnecting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Unplug aria-hidden="true" />}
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
