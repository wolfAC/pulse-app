"use client";

import { Download, Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { Level } from "@/components/ui/plate-parts";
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
      ? "Installing. Zenso restarts by itself when this finishes."
      : phase === "handed-off"
        ? "The download has started. Open the file when it finishes to install Zenso."
        : phase === "downloading"
          ? "Downloading the update. You can close this and keep using Zenso."
          : phase === "error"
            ? (error ?? "The update did not finish.")
            : manual
              ? "Download it and open the file to install it."
              : "It installs by itself and opens again when it is done.";

  return (
    <ResponsiveDialog open={state.dialogOpen} onOpenChange={onOpenChange} plates="blue-pale">
      <ResponsiveDialogContent data-cy="update-dialog">
        <ResponsiveDialogHeader>
          <DialogTitle>{version ? `Zenso ${version} is ready` : "A new version is ready"}</DialogTitle>
          <ResponsiveDialogDescription data-cy="update-dialog-status">{description}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
          {notes && !busy
            ? notes.split("\n").map((line, i) => {
                const text = line.replace(/^\s*[-*#]+\s*/, "").trim();
                return text && <p key={i} className="border-b border-border py-2.5 font-semibold wrap-break-word">{text}</p>;
              })
            : null}

          {busy ? (
            <div data-cy="update-progress">
              <Level value={phase === "installing" ? 1 : (percent ?? 0) / 100} label="Update download progress" className={percent === undefined && phase === "downloading" ? "animate-pulse" : undefined} />
              <div className="mt-2 flex justify-between text-[0.9375rem] tabular-nums">
                <span>{phase === "installing" ? "Installing" : percent === undefined ? "Downloading" : `${percent}%`}</span>
                {phase === "downloading" && downloaded > 0 ? (
                  <span>{total ? `${formatBytes(downloaded)} of ${formatBytes(total)}` : formatBytes(downloaded)}</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <ResponsiveDialogFooter>
          {phase === "available" || phase === "error" ? (
            <Button size="lg" icon={phase === "error" ? <RefreshCw /> : <Download />} onClick={onDownload} data-cy="update-download-button">
              {phase === "error" ? "Try again" : manual ? "Download" : "Update now"}
            </Button>
          ) : null}
          {busy ? (
            <Button size="lg" icon={<Loader2 className="animate-spin" />} disabled>
              {phase === "installing" ? "Installing" : "Downloading"}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={() => onOpenChange(false)} data-cy="update-later-button">
            {busy || phase === "handed-off" ? "Close" : "Later"}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
