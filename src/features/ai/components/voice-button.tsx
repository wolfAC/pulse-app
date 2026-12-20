"use client";

import { Loader2, Mic, Square, Volume2, VolumeX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

import type { SttModelOption } from "../constants";
import type { VoiceStatus } from "../hooks/use-voice-input";

interface VoiceButtonProps {
  status: VoiceStatus;
  level: number;
  disabled?: boolean;
  onStart: () => void;
  onStop: () => void;
}

/** Presentational mic button: idle, listening (with a level ring), reading what was said. */
export function VoiceButton({ status, level, disabled, onStart, onStop }: VoiceButtonProps) {
  if (status === "unavailable") return null;
  const listening = status === "listening";
  const busy = status === "transcribing" || status === "downloading";
  return (
    <Button
      variant={listening ? "default" : "ghost"}
      size="icon"
      className="size-11 shrink-0 rounded-full"
      aria-label={listening ? "Stop listening" : busy ? "Working on it" : "Talk to the assistant"}
      aria-pressed={listening}
      data-cy="assistant-mic"
      data-cy-status={status}
      disabled={disabled || busy}
      onClick={listening ? onStop : onStart}
      style={listening ? { boxShadow: `0 0 0 ${Math.round(2 + level * 6)}px hsl(var(--primary) / 0.25)` } : undefined}
    >
      {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : listening ? <Square className="size-4" aria-hidden="true" /> : <Mic className="size-5" aria-hidden="true" />}
    </Button>
  );
}

interface VoiceStatusLineProps {
  status: VoiceStatus;
  /** The voice model that will be downloaded and used. */
  model: SttModelOption;
  error: string | null;
  progress: number;
  onDownload: () => void;
  onNotNow: () => void;
}

/** What the voice feature is doing, and the one-time download offer. Announced to screen readers. */
export function VoiceStatusLine({ status, model, error, progress, onDownload, onNotNow }: VoiceStatusLineProps) {
  if (status === "needs_model") {
    return (
      <div className="space-y-2 rounded-xl border bg-background p-3 text-sm" data-cy="voice-setup">
        <p>
          Talking to the assistant works on this device. Download the voice model once ({model.label}, {model.downloadMB} MB). You can pick another in Settings. Your voice is turned into text here and is
          never recorded or uploaded.
        </p>
        <div className="flex gap-2">
          <Button size="sm" data-cy="voice-download" onClick={onDownload}>
            Download voice model
          </Button>
          <Button size="sm" variant="outline" data-cy="voice-not-now" onClick={onNotNow}>
            Not now
          </Button>
        </div>
      </div>
    );
  }
  if (status === "downloading") {
    return (
      <div className="space-y-1" data-cy="voice-progress" role="status">
        <p className="text-xs text-muted-foreground">Getting the voice model ready…</p>
        <Progress value={Math.round(progress * 100)} />
      </div>
    );
  }
  return (
    <p className="min-h-4 text-xs text-muted-foreground" role="status" aria-live="polite" data-cy="voice-status">
      {status === "listening" ? "Listening… pause when you're done, or tap stop." : status === "transcribing" ? "Reading what you said…" : (error ?? "")}
    </p>
  );
}

interface SpeakToggleProps {
  on: boolean;
  speaking: boolean;
  onToggle: () => void;
}

export function SpeakToggle({ on, speaking, onToggle }: SpeakToggleProps) {
  return (
    <Button variant="ghost" size="icon" className="size-11" aria-label={on ? "Turn off spoken replies" : "Turn on spoken replies"} aria-pressed={on} data-cy="assistant-speak-toggle" data-cy-speaking={speaking} onClick={onToggle}>
      {on ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5" aria-hidden="true" />}
    </Button>
  );
}
