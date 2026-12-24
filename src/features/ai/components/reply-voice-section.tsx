"use client";

import { Trash2, Volume2 } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { SettingsSection } from "@/features/settings/components/settings-ui";
import { cn } from "@/lib/utils";

import { useTransferSpeed } from "../hooks/use-transfer-speed";
import { useTtsVoice } from "../hooks/use-tts-voice";
import { useVoiceOutput } from "../hooks/use-voice-output";
import { TTS_DOWNLOAD_MB, TTS_VOICES } from "../voice/tts-engine";
import { TransferPanel } from "./model-setup-card";

const SAMPLE = "Hi, this is how I will sound. You spent twelve hundred rupees on food this week, ten percent less than last week.";

/** Settings: the natural voice that reads replies aloud. Downloaded once, runs on this device. */
export function ReplyVoiceSection({ id }: { id?: string }) {
  const tts = useTtsVoice();
  const speech = useVoiceOutput();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const transfer = useTransferSpeed(tts.busy ? tts.progress : null, TTS_DOWNLOAD_MB);
  if (!tts.available) return null;

  return (
    <SettingsSection id={id} title="Reply voice" description="The voice that reads the assistant's replies aloud.">
      <div className="space-y-3" data-cy="reply-voice">
        <p className="text-xs text-muted-foreground">
          The natural voice sounds like a person and runs on this device; your replies are never sent anywhere. Download it once (about {TTS_DOWNLOAD_MB} MB, use
          Wi-Fi). Until then the built-in voice is used. Tap a voice to hear it.
        </p>

        {tts.downloaded && (
          <div className="grid gap-2" role="radiogroup" aria-label="Voice" data-cy="reply-voice-list">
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
                <span className="font-medium">{v.label}</span>
                <span className="text-xs text-muted-foreground">{v.note}</span>
              </button>
            ))}
          </div>
        )}

        {!tts.busy && tts.downloaded && (
          <>
            <Button
              type="button"
              variant="destructive"
              className="h-11 w-full bg-destructive text-white hover:bg-destructive/90"
              data-cy="reply-voice-delete"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete natural voice
            </Button>
          </>
        )}
        {!tts.busy && !tts.downloaded && (
          <Button type="button" className="h-11 w-full" data-cy="reply-voice-download" onClick={() => void tts.download()}>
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

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent data-cy="reply-voice-delete-confirm">
          <AlertDialogHeader icon={Volume2}>
            <AlertDialogTitle>Delete the natural voice?</AlertDialogTitle>
            <AlertDialogDescription>This frees the space it uses. Replies will be read in the built-in voice until you download it again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-cy="reply-voice-delete-confirm-button"
              onClick={() => void tts.remove()}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}
