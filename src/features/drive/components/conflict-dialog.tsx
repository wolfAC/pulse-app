"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { capitalizeFirst } from "@/lib/utils";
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

const fieldName = (key: string) => capitalizeFirst(key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase());

/** A stored value as a person reads it. */
function show(value: unknown) {
  if (value === undefined || value === null || value === "") return "empty";
  if (typeof value === "number" && value > 1e11) return new Date(value).toLocaleString();
  return typeof value === "object" ? JSON.stringify(value) : String(value);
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
  const name = String(local.title ?? local.name ?? local.description ?? entityType);

  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()}>
      <ResponsiveDialogContent
        data-cy="conflict-dialog"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <ResponsiveDialogHeader>
          <DialogTitle>Which one is right?</DialogTitle>
          <ResponsiveDialogDescription>
            {name} changed here and in Google Drive.
            {conflictProgress && <span className="block">Conflict {conflictProgress.current} of {conflictProgress.total}</span>}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          {diffs.map((d) => (
            <div key={d.field} className="flex min-h-14 items-center justify-between gap-3 border-b border-border">
              <span className="shrink-0 text-[1.0625rem]">{fieldName(d.field)}</span>
              <Select value={fieldChoices[d.field]} onValueChange={(v) => chooseField(d.field, v as "local" | "remote")}>
                <SelectTrigger aria-label={fieldName(d.field)} data-cy={`conflict-field-${d.field}`} className="min-w-0 border-0 bg-transparent px-0 text-[1.0625rem] font-semibold shadow-none dark:bg-transparent">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">{show(d.localValue)}, this device</SelectItem>
                  <SelectItem value="remote">{show(d.remoteValue)}, Drive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>

        <ResponsiveDialogFooter>
          <Button size="lg" icon={<Check />} onClick={() => onResolve("merge", fieldChoices)} data-cy="conflict-merge">
            Keep these
          </Button>
          <div className="flex justify-center gap-2">
            <Button variant="ghost" onClick={() => onResolve("local")} data-cy="conflict-keep-local">
              All from here
            </Button>
            <Button variant="ghost" onClick={() => onResolve("remote")} data-cy="conflict-keep-remote">
              All from Drive
            </Button>
          </div>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
