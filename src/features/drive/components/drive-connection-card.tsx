"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDrive } from "../hooks/useDrive";
import { useAuth } from "@/providers/AuthProvider";
import { ConflictDialog } from "./conflict-dialog";
import { Cloud, CloudOff, Loader2, ArrowUpCircle, ArrowDownCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

export function DriveConnectionCard() {
  const { user } = useAuth();
  const {
    isConnected,
    connectDrive,
    disconnectDrive,
    isConnecting,
    isSyncing,
    backupNow,
    restoreNow,
    syncNow,
    activeConflict,
    resolveConflict,
    syncSummary
  } = useDrive();

  if (!user?.id) return null;

  return (
    <>
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className={cn(
              "p-2 rounded-lg",
              isConnected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
            )}>
              {isConnected ? <Cloud className="size-5" /> : <CloudOff className="size-5" />}
            </div>
            <div>
              <CardTitle>Google Drive Backup</CardTitle>
              <CardDescription>
                Securely back up your app data to your private Drive space.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
            <span className="text-sm font-medium">Connection Status</span>
            <span className={cn(
              "text-xs font-bold uppercase tracking-wider",
              isConnected ? "text-emerald-500" : "text-rose-500"
            )}>
              {isConnected ? "Connected" : "Disconnected"}
            </span>
          </div>

          {!isConnected ? (
            <Button
              className="w-full gap-2"
              onClick={connectDrive}
              disabled={isConnecting}
            >
              {isConnecting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Connect Google Drive"
              )}
            </Button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => backupNow(user.id)}
                disabled={isSyncing}
              >
                <ArrowUpCircle className="size-4" />
                Backup
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => restoreNow(user.id)}
                disabled={isSyncing}
              >
                <ArrowDownCircle className="size-4" />
                Restore
              </Button>
              <Button
                className="col-span-2 gap-2"
                onClick={() => syncNow(user.id)}
                disabled={isSyncing}
              >
                {isSyncing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                Sync Across Devices
              </Button>
              <Button
                variant="ghost"
                className="col-span-2 text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                onClick={disconnectDrive}
              >
                Disconnect Google Drive
              </Button>
            </div>
          )}

          {syncSummary && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs space-y-1">
              <p className="font-bold uppercase tracking-wider mb-1">Sync Summary</p>
              <div className="flex justify-between">
                <span>Inserted:</span> <span>{syncSummary.inserted}</span>
              </div>
              <div className="flex justify-between">
                <span>Updated:</span> <span>{syncSummary.updated}</span>
              </div>
              <div className="flex justify-between">
                <span>Duplicates Removed:</span> <span>{syncSummary.duplicatesRemoved}</span>
              </div>
              <div className="flex justify-between">
                <span>Conflicts Resolved:</span> <span>{syncSummary.conflictsFound}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {activeConflict && (
        <ConflictDialog
          conflict={activeConflict}
          onResolve={(res) => resolveConflict(res, user.id)}
          onClose={() => {}}
        />
      )}
    </>
  );
}
