"use client";

import { Download } from "lucide-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { usePopOpen } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { LinkRow } from "@/features/settings/components/settings-ui";

import type { SttModelOption } from "../constants";
import { useTransferSpeed } from "../hooks/use-transfer-speed";
import { useVoiceModels } from "../hooks/use-voice-models";
import { TransferPanel } from "./model-setup-card";
import { VoiceModelPicker } from "./voice-model-picker";

/**
 * Settings: choose the on-device voice model the mic uses, check this device, download and delete.
 * The same steps as the assistant model: choosing a model that is not on the device asks to download it.
 * Shown wherever the speech model can run on the device (the apps and, with three models, browsers).
 */
export function VoiceModelSection() {
  const voice = useVoiceModels();
  const [confirmModel, setConfirmModel] = useState<SttModelOption | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [open, setOpen] = usePopOpen("listening");

  const busy = voice.busy;
  const busyModel = busy ? voice.models.find((m) => m.id === busy.modelId) : undefined;
  const transfer = useTransferSpeed(busy ? voice.progress : null, busyModel?.downloadMB ?? null);
  if (!voice.available) return null;

  const selected = voice.models.find((m) => m.id === voice.activeId) ?? voice.models[0];
  const selectedDownloaded = voice.downloadedIds.includes(selected.id);
  const anyDownloaded = voice.downloadedIds.length > 0;
  const hasBenchmark = Object.keys(voice.benchmarks).length > 0;

  const choose = async (model: SttModelOption) => {
    const ready = await voice.select(model);
    if (!ready) setConfirmModel(model);
  };

  return (
    <>
      <LinkRow title="Listening" value={`${selected.label}, ${selected.downloadMB} MB`} openCy="voice-model-row" onOpen={() => setOpen(true)} />
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>What should it listen with?</DialogTitle>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-6" data-cy="voice-models">
        <p className="text-[0.9375rem] text-muted-foreground">
          Your voice is turned into text on this device. It is never recorded, stored or uploaded. A bigger model hears numbers and names better but
          takes longer and more memory. Choose one, then download it once; it works offline after that, so use Wi-Fi.
        </p>

        <VoiceModelPicker
          models={voice.models}
          selectedId={selected.id}
          downloadedIds={voice.downloadedIds}
          benchmarks={voice.benchmarks}
          onSelect={(model) => void choose(model)}
          disabled={!!busy}
        />

        {/* One action at a time: check the device, then download, then (once it is on the device) delete. */}
        {!busy && selectedDownloaded && (
          <Button
            type="button" variant="ghost"
            className="w-full text-destructive"
            data-cy="voice-delete-models"
            onClick={() => setConfirmDelete(true)}
          >
            Delete downloaded voice models
          </Button>
        )}
        {!busy && !selectedDownloaded && (!hasBenchmark && !voice.error ? (
          <Button type="button" size="lg" icon={<Download />} className="w-full" data-cy="voice-check-device" onClick={() => void voice.check()}>
            Check my device
          </Button>
        ) : (
          <Button type="button" size="lg" icon={<Download />} className="w-full" data-cy="voice-download-model" onClick={() => void voice.download(selected)}>
            Download model
          </Button>
        ))}

        {busy?.kind === "check" && (
          <div data-cy="voice-check-progress">
            <TransferPanel
              title="Checking your device"
              hint={anyDownloaded ? "Timing each voice model on a short clip." : "Getting the smallest voice model first, then timing it."}
              progress={voice.progress}
              transfer={transfer}
              totalMB={anyDownloaded ? null : busyModel?.downloadMB}
            />
          </div>
        )}
        {busy?.kind === "download" && (
          <div data-cy="voice-progress">
            <TransferPanel
              title={`Downloading ${busyModel?.label ?? "the voice model"}`}
              hint="Keep this screen open until it finishes."
              progress={voice.progress}
              transfer={transfer}
              totalMB={busyModel?.downloadMB}
            />
          </div>
        )}
        {voice.error && (
          <p className="text-sm text-destructive" role="alert" data-cy="voice-error">
            {voice.error}
          </p>
        )}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <AlertDialog open={confirmModel !== null} onOpenChange={(open) => !open && setConfirmModel(null)}>
        <AlertDialogContent data-cy="voice-download-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Download {confirmModel?.label ?? "the voice model"} first?</AlertDialogTitle>
            <AlertDialogDescription>
              This voice model has to be downloaded before the mic can use it (about {confirmModel?.downloadMB ?? "?"} MB). It downloads once and then
              works offline. Use Wi-Fi if you can.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-cy="voice-download-cancel">Not now</AlertDialogCancel>
            <AlertDialogAction
              data-cy="voice-download-confirm-button"
              onClick={() => {
                const model = confirmModel;
                setConfirmModel(null);
                if (model) void voice.download(model);
              }}
            >
              Download
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent data-cy="voice-delete-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the voice models?</AlertDialogTitle>
            <AlertDialogDescription>
              This frees the space they use on this device. The mic will ask to download a voice model again before it listens.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-cy="voice-delete-cancel">Keep them</AlertDialogCancel>
            <AlertDialogAction
              tone="danger"
              data-cy="voice-delete-confirm-button"
              onClick={() => void voice.removeAll()}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
