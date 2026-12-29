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
import { cn } from "@/lib/utils";

import { useTransferSpeed } from "../hooks/use-transfer-speed";
import { useTtsVoice } from "../hooks/use-tts-voice";
import { useVoiceOutput } from "../hooks/use-voice-output";
import { TTS_DOWNLOAD_MB, TTS_VOICES } from "../voice/tts-engine";
import { TransferPanel } from "./model-setup-card";

const SAMPLE = "Hi, this is how I will sound. You spent twelve hundred rupees on food this week, ten percent less than last week.";

/** Settings: the natural voice that reads replies aloud. Downloaded once, runs on this device. */
export function ReplyVoiceSection() {
  const tts = useTtsVoice();
  const speech = useVoiceOutput();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [open, setOpen] = usePopOpen("voice");
  const transfer = useTransferSpeed(tts.busy ? tts.progress : null, TTS_DOWNLOAD_MB);
  if (!tts.available) return null;

  return (
    <>
      <LinkRow title="Voice" value={tts.downloaded ? `Natural, ${TTS_DOWNLOAD_MB} MB` : "Built in"} openCy="reply-voice-row" onOpen={() => setOpen(true)} />
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <DialogTitle>Which voice?</DialogTitle>
          </ResponsiveDialogHeader>
          <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-6" data-cy="reply-voice">
        <p className="text-[0.9375rem] text-muted-foreground">
          The natural voice sounds like a person and runs on this device; your replies are never sent anywhere. Download it once (about {TTS_DOWNLOAD_MB} MB, use
          Wi-Fi). Until then the built-in voice is used. Tap a voice to hear it.
        </p>

        {tts.downloaded && (
          <div role="radiogroup" aria-label="Voice" data-cy="reply-voice-list">
            {TTS_VOICES.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={tts.voiceId === v.id}
                data-cy={`reply-voice-${v.id}`}
                onClick={() => {
                  // Say a sample in the tapped voice (started inside the tap so the browser allows sound), then keep the choice.
                  speech.speak(SAMPLE, v.id);
                  if (tts.voiceId !== v.id) void tts.choose(v.id);
                }}
                className={cn(
                  "flex min-h-11 items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                  tts.voiceId === v.id ? "border-primary bg-primary/10" : "border-border hover:bg-muted",
                )}
              >
                <span className="text-[1.0625rem] font-semibold">{v.label}</span>
                <span className="text-[0.9375rem] text-muted-foreground">{v.note}</span>
              </button>
            ))}
          </div>
        )}

        {!tts.busy && tts.downloaded && (
          <>
            <Button
              type="button" variant="ghost"
              className="w-full text-destructive"
              data-cy="reply-voice-delete"
              onClick={() => setConfirmDelete(true)}
            >
              Delete natural voice
            </Button>
          </>
        )}
        {!tts.busy && !tts.downloaded && (
          <Button type="button" size="lg" icon={<Download />} className="w-full" data-cy="reply-voice-download" onClick={() => void tts.download()}>
            Download natural voice
          </Button>
        )}
        {tts.busy && (
          <div data-cy="reply-voice-progress">
            <TransferPanel title="Downloading the natural voice" hint="Keep this screen open until it finishes." progress={tts.progress} transfer={transfer} totalMB={TTS_DOWNLOAD_MB} />
          </div>
        )}
        {tts.error && (
          <p className="text-sm text-destructive" role="alert" data-cy="reply-voice-error">
            {tts.error}
          </p>
        )}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent data-cy="reply-voice-delete-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the natural voice?</AlertDialogTitle>
            <AlertDialogDescription>This frees the space it uses. Replies will be read in the built-in voice until you download it again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              tone="danger"
              data-cy="reply-voice-delete-confirm-button"
              onClick={() => void tts.remove()}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
