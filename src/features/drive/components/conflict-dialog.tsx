"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { cn } from "@/lib/utils";
import { ArrowRightLeft, Cloud, Smartphone } from "lucide-react";
import { useState } from "react";
import { SyncConflict } from "../workers/sync.worker";
import { FieldChoices } from "../types";

interface ConflictField {
  field: string;
  localValue: unknown;
  remoteValue: unknown;
}

interface ConflictDialogProps {
  conflict: SyncConflict;
  conflictProgress?: { current: number; total: number } | null;
  onResolve: (resolution: "local" | "remote" | "merge", fieldChoices?: FieldChoices) => void;
  onClose: () => void;
}

export function ConflictDialog({
  conflict,
  conflictProgress,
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

  // Per-field merge choice — defaults to "remote" for every field, matching
  // this dialog's prior (implicit, non-adjustable) always-remote-wins
  // behavior, but now genuinely per-field and user-editable rather than a
  // fixed outcome hidden behind a "Merge" button that didn't actually merge.
  const [fieldChoices, setFieldChoices] = useState<FieldChoices>(() =>
    Object.fromEntries(diffs.map((d) => [d.field, "remote"])),
  );

  const chooseField = (field: string, source: "local" | "remote") =>
    setFieldChoices((prev) => ({ ...prev, [field]: source }));

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      preventDismiss
    >
        <ResponsiveDialogContent
          className="max-w-3xl max-h-[80vh] md:max-h-[64vh] overflow-y-auto"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
        <ResponsiveDialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="icon-tile size-8 rounded-xl text-primary-emphasis">
              <ArrowRightLeft className="size-4" aria-hidden="true" />
            </span>
            Sync Conflict: {entityType}
            {conflictProgress && (
              <span className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">
                Conflict {conflictProgress.current} of {conflictProgress.total}
              </span>
            )}
          </DialogTitle>
          <ResponsiveDialogDescription>
            Both this device and Google Drive have modified this record since
            the last sync. Pick which version wins for each field, or keep one
            side entirely.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
          <Card data-glass="off" className="gap-0 p-4 space-y-4 rounded-xl border-0 bg-foreground/4 shadow-none">
            <div className="flex items-center gap-2 text-[0.9375rem] font-semibold tracking-tight text-foreground">
              <Smartphone className="size-4" aria-hidden="true" />
              Local Version
            </div>
            <div className="space-y-3">
              {diffs.map((d) => (
                <div key={d.field} className="text-sm">
                  <span className="mb-1 text-muted-foreground block text-xs font-medium">
                    {d.field}
                  </span>
                  <button
                    type="button"
                    onClick={() => chooseField(d.field, "local")}
                    className={cn(
                      "w-full min-h-11 text-left px-3 py-2 rounded-lg bg-background border border-border transition-colors ease-ios",
                      fieldChoices[d.field] === "local"
                        ? "border-primary ring-1 ring-primary"
                        : "hover:border-foreground/30",
                    )}
                    aria-pressed={fieldChoices[d.field] === "local"}
                  >
                    {String(d.localValue ?? "empty")}
                  </button>
                </div>
              ))}
            </div>
            <Button className="w-full" onClick={() => onResolve("local")}>
              Keep Local Version
            </Button>
          </Card>

          <Card data-glass="off" className="gap-0 p-4 space-y-4 rounded-xl border-primary/20 bg-primary/6 shadow-none">
            <div className="flex items-center gap-2 text-[0.9375rem] font-semibold tracking-tight text-primary-emphasis">
              <Cloud className="size-4" aria-hidden="true" />
              Drive Version
            </div>
            <div className="space-y-3">
              {diffs.map((d) => (
                <div key={d.field} className="text-sm">
                  <span className="mb-1 text-muted-foreground block text-xs font-medium">
                    {d.field}
                  </span>
                  <button
                    type="button"
                    onClick={() => chooseField(d.field, "remote")}
                    className={cn(
                      "w-full min-h-11 text-left px-3 py-2 rounded-lg bg-background border border-border transition-colors ease-ios",
                      fieldChoices[d.field] === "remote"
                        ? "border-primary ring-1 ring-primary"
                        : "hover:border-foreground/30",
                    )}
                    aria-pressed={fieldChoices[d.field] === "remote"}
                  >
                    {String(d.remoteValue ?? "empty")}
                  </button>
                </div>
              ))}
            </div>
            <Button className="w-full" onClick={() => onResolve("remote")}>
              Keep Drive Version
            </Button>
          </Card>
        </div>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <p className="flex-1 self-center text-xs text-muted-foreground">
            Tap a field above to choose its source, then save the merge.
          </p>
          <Button
            variant="secondary"
            className="shrink-0"
            onClick={() => onResolve("merge", fieldChoices)}
          >
            Save Merged Version
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
