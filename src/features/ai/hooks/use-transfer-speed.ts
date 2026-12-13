"use client";

import { useEffect, useRef, useState } from "react";

import type { LLMLoadProgress } from "../types";

export interface TransferStats {
  /** 0 to 100 */
  percent: number;
  /** Megabytes per second over the last few seconds; null until there is enough to measure. */
  mbPerSec: number | null;
  /** Seconds left at the current speed; null while the speed is unknown. */
  etaSec: number | null;
}

/** Samples older than this are dropped, so the speed follows the connection as it changes. */
const WINDOW_MS = 5000;

/**
 * Turns the engine's load progress (a 0..1 fraction) into a download speed, given the model's
 * approximate size. Pass `progress = null` when nothing is transferring.
 */
export function useTransferSpeed(progress: LLMLoadProgress | null, totalMB: number | null): TransferStats | null {
  const samples = useRef<{ t: number; fraction: number }[]>([]);
  const [stats, setStats] = useState<TransferStats | null>(null);
  const active = progress !== null;
  const fraction = progress?.progress ?? 0;

  useEffect(() => {
    if (!active) {
      samples.current = [];
      setStats(null);
      return;
    }
    const now = performance.now();
    const list = samples.current;
    // A fraction that moves backwards means a new transfer started.
    if (list.length && fraction < list[list.length - 1].fraction) list.length = 0;
    list.push({ t: now, fraction });
    while (list.length > 2 && now - list[0].t > WINDOW_MS) list.shift();

    const first = list[0];
    const seconds = (now - first.t) / 1000;
    const movedMB = totalMB != null ? (fraction - first.fraction) * totalMB : 0;
    const mbPerSec = seconds >= 1 && movedMB > 0 ? movedMB / seconds : null;
    const etaSec = mbPerSec && totalMB != null ? ((1 - fraction) * totalMB) / mbPerSec : null;
    setStats({ percent: Math.round(fraction * 100), mbPerSec, etaSec });
  }, [active, fraction, totalMB]);

  return stats;
}

/** "3.2 MB/s" or "850 KB/s". */
export function formatSpeed(mbPerSec: number): string {
  return mbPerSec >= 1 ? `${mbPerSec.toFixed(1)} MB/s` : `${Math.round(mbPerSec * 1024)} KB/s`;
}

/** "about 45 s left" / "about 2 min left". */
export function formatEta(sec: number): string {
  return sec < 90 ? `about ${Math.max(1, Math.round(sec))} s left` : `about ${Math.round(sec / 60)} min left`;
}
