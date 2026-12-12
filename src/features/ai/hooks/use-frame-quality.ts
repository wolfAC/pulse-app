"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { analyzeFrame, rgbaToGray, type FrameVerdict } from "../utils/frame-quality";

// Wide enough that printed receipt text still has detail to judge focus on (about 1-2 ms per frame).
const ANALYSIS_WIDTH = 320;
const INTERVAL_MS = 250;

/**
 * Judges the camera preview about four times a second on a small copy of the frame, so the guide
 * ("more light", "hold still", ...) follows what the person is doing. `steadyMs` is how long the
 * frame has been continuously good, which the scanner uses to decide when to capture on its own.
 */
export function useFrameQuality(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean) {
  const [verdict, setVerdict] = useState<FrameVerdict | null>(null);
  const [steadyMs, setSteadyMs] = useState(0);
  const previous = useRef<Uint8Array | null>(null);
  const goodSince = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      previous.current = null;
      goodSince.current = null;
      setVerdict(null);
      setSteadyMs(0);
      return;
    }
    const canvas = document.createElement("canvas");
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || !video.videoWidth || video.readyState < 2) return;
      const width = ANALYSIS_WIDTH;
      const height = Math.max(8, Math.round((ANALYSIS_WIDTH * video.videoHeight) / video.videoWidth));
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, width, height);
      const gray = rgbaToGray(ctx.getImageData(0, 0, width, height).data, width, height);
      const next = analyzeFrame(gray, width, height, previous.current);
      previous.current = gray;

      const now = performance.now();
      if (next.ok) goodSince.current ??= now;
      else goodSince.current = null;
      setVerdict(next);
      setSteadyMs(goodSince.current === null ? 0 : now - goodSince.current);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [enabled, videoRef]);

  return { verdict, steadyMs };
}
