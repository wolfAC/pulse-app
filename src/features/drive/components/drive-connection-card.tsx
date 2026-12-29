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
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Row } from "@/components/ui/plate-parts";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { LinkRow, SwitchRow } from "@/features/settings/components/settings-ui";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useAuth } from "@/providers/AuthProvider";
import { Cloud, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useDrive } from "../hooks/useDrive";
import { ConflictDialog } from "./conflict-dialog";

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
  const [open, setOpen] = useState(false);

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
  const status = isConnected ? "Connected" : "Not connected";
  const state = isSyncing ? "Syncing…" : synced ? "Backed up this session" : "Syncs by itself. Tap sync to run it now";

  return (
    <>
      <LinkRow
        title="Google Drive backup"
        sub={<span data-cy="drive-status">{status}</span>}
        openCy="drive-open"
        onOpen={() => setOpen(true)}
      />

      <ResponsiveDialog open={open} onOpenChange={setOpen} plates="blue-pale">
        <ResponsiveDialogContent data-cy="drive-dialog">
          <ResponsiveDialogHeader>
            <DialogTitle>Google Drive</DialogTitle>
            <DialogDescription data-cy="drive-sync-state">
              {isConnected ? state : "Back up your data and sync it across devices."}
            </DialogDescription>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            {isConnected && <SwitchRow title="Auto sync" checked={autoSync} onCheckedChange={onAutoSyncChange} dataCy="drive-auto-sync" />}
            {isConnected &&
              syncSummary &&
              (
                [
                  ["Inserted", syncSummary.inserted],
                  ["Updated", syncSummary.updated],
                  ["Duplicates removed", syncSummary.duplicatesRemoved],
                  ["Conflicts resolved", syncSummary.conflictsFound],
                ] as const
              ).map(([label, value]) => <Row key={label} title={label} value={value} className="min-h-12 py-2" />)}
          </div>
          <ResponsiveDialogFooter>
            {isConnected ? (
              <>
                <Button size="lg" icon={<RefreshCw />} onClick={() => syncNow(user.id)} disabled={isSyncing || isDisconnecting} data-cy="drive-sync-button">
                  {isSyncing ? "Syncing…" : "Sync now"}
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" disabled={isDisconnecting || isSyncing} data-cy="drive-disconnect-button">
                      {isDisconnecting ? "Disconnecting…" : "Disconnect"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Disconnect Google Drive?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Zenso stops backing up to Drive until you connect again. The data on this device stays.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep it</AlertDialogCancel>
                      <AlertDialogAction tone="danger" onClick={disconnectDrive}>Disconnect</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : (
              <Button size="lg" icon={<Cloud />} onClick={connectDrive} disabled={isConnecting}>
                {isConnecting ? "Connecting…" : "Connect"}
              </Button>
            )}
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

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
