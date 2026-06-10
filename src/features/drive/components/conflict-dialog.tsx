"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import { ArrowRightLeft, CheckCircle2, RotateCcw } from "lucide-react";
import { SyncConflict } from "../workers/sync.worker";
interface ConflictField {
  field: string;
  localValue: unknown;
  remoteValue: unknown;
}

interface ConflictDialogProps {
  conflict: SyncConflict;
  onResolve: (resolution: "local" | "remote" | "merge") => void;
  onClose: () => void;
}

export function ConflictDialog({
  conflict,
  onResolve,
  onClose,
}: ConflictDialogProps) {
  const { local, remote, entityType } = conflict;

  // Identify differing fields
  const diffs: ConflictField[] = [];
  const allKeys = new Set([...Object.keys(local), ...Object.keys(remote)]);

  allKeys.forEach((key) => {
    if (key === "id" || key === "updatedAt") return;
    if (JSON.stringify(local[key]) !== JSON.stringify(remote[key])) {
      diffs.push({
        field: key,
        localValue: local[key],
        remoteValue: remote[key],
      });
    }
  });

  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()}>
        <ResponsiveDialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="size-5 text-primary" />
            Sync Conflict: {entityType}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Both this device and Google Drive have modified this record since
            the last sync.
          </p>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
          <Card className="p-4 space-y-4 border-primary/20 bg-primary/5">
            <div className="flex items-center gap-2 font-bold text-primary">
              <CheckCircle2 className="size-4" />
              Local Version
            </div>
            <div className="space-y-3">
              {diffs.map((d) => (
                <div key={d.field} className="text-sm">
                  <span className="text-muted-foreground block text-xs uppercase font-semibold">
                    {d.field}
                  </span>
                  <div className="p-2 rounded bg-background border">
                    {String(d.localValue ?? "empty")}
                  </div>
                </div>
              ))}
            </div>
            <Button className="w-full" onClick={() => onResolve("local")}>
              Keep Local Version
            </Button>
          </Card>

          <Card className="p-4 space-y-4 border-primary/20 bg-primary/5">
            <div className="flex items-center gap-2 font-bold text-primary">
              <RotateCcw className="size-4" />
              Drive Version
            </div>
            <div className="space-y-3">
              {diffs.map((d) => (
                <div key={d.field} className="text-sm">
                  <span className="text-muted-foreground block text-xs uppercase font-semibold">
                    {d.field}
                  </span>
                  <div className="p-2 rounded bg-background border">
                    {String(d.remoteValue ?? "empty")}
                  </div>
                </div>
              ))}
            </div>
            <Button className="w-full" onClick={() => onResolve("remote")}>
              Keep Drive Version
            </Button>
          </Card>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="ghost" className="flex-1" onClick={() => onResolve("merge")}>
            Merge Fields Manually
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
