"use client";

import { Download, Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";

import { downloadPercent, formatBytes } from "../lib/format";
import type { AppUpdateState } from "../types";

interface UpdateDialogProps {
  state: AppUpdateState;
  onOpenChange: (open: boolean) => void;
  onDownload: () => void;
}

/** Presentational: shows the update and its download progress. The host owns the download. */
export function UpdateDialog({ state, onOpenChange, onDownload }: UpdateDialogProps) {
  const { phase, version, notes, manual, downloaded, total, error } = state;
  const busy = phase === "downloading" || phase === "installing";
  const percent = downloadPercent(downloaded, total);

  const description =
    phase === "installing"
      ? "Installing. Pulse restarts by itself when this finishes."
      : phase === "handed-off"
        ? "The download has started. Open the file when it finishes to install Pulse."
        : phase === "downloading"
          ? "Downloading the update. You can close this and keep using Pulse."
          : phase === "error"
            ? (error ?? "The update did not finish.")
            : version
              ? `Pulse ${version} is ready.`
              : "A new version of Pulse is ready.";

  return (
    <ResponsiveDialog open={state.dialogOpen} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent showCloseButton={false} data-cy="update-dialog">
        <ResponsiveDialogHeader className="pt-4">
          <DialogTitle>Update available</DialogTitle>
          <ResponsiveDialogDescription data-cy="update-dialog-status">{description}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <div className="space-y-4 px-4 pb-2">
          {notes && phase !== "downloading" && phase !== "installing" ? (
            <p className="max-h-40 overflow-y-auto text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
              {notes}
            </p>
          ) : null}

          {busy ? (
            <div className="space-y-2" data-cy="update-progress">
              <Progress
                value={phase === "installing" ? 100 : (percent ?? 0)}
                aria-label="Update download progress"
                className={percent === undefined && phase === "downloading" ? "animate-pulse" : undefined}
              />
              <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                <span>{phase === "installing" ? "Installing" : percent === undefined ? "Downloading" : `${percent}%`}</span>
                {phase === "downloading" && downloaded > 0 ? (
                  <span>{total ? `${formatBytes(downloaded)} of ${formatBytes(total)}` : formatBytes(downloaded)}</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <ResponsiveDialogFooter className="flex-row gap-2">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)} data-cy="update-later-button">
            {busy || phase === "handed-off" ? "Close" : "Later"}
          </Button>
          {phase === "available" || phase === "error" ? (
            <Button className="flex-1" onClick={onDownload} data-cy="update-download-button">
              {phase === "error" ? (
                <RefreshCw className="size-4" aria-hidden="true" />
              ) : (
                <Download className="size-4" aria-hidden="true" />
              )}
              {phase === "error" ? "Try again" : manual ? "Download" : "Download & install"}
            </Button>
          ) : null}
          {busy ? (
            <Button className="flex-1" disabled>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {phase === "installing" ? "Installing" : "Downloading"}
            </Button>
          ) : null}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
