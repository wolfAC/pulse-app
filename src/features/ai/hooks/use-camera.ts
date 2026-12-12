"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "starting" | "ready" | "denied" | "unavailable" | "error";

interface ImageCaptureLike {
  takePhoto(): Promise<Blob>;
}
type ImageCaptureCtor = new (track: MediaStreamTrack) => ImageCaptureLike;

// Read the name by duck typing: an error from another window or realm fails `instanceof`.
const errorName = (e: unknown): string =>
  typeof e === "object" && e !== null && typeof (e as { name?: unknown }).name === "string" ? (e as { name: string }).name : "";

/** Resolves once the video has a decoded frame (so a photo taken right away is not empty), or after a short wait. */
function whenFrameReady(video: HTMLVideoElement, timeoutMs = 4000): Promise<void> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const check = () => {
      if ((video.videoWidth > 0 && video.readyState >= 2) || Date.now() - startedAt > timeoutMs) resolve();
      else window.setTimeout(check, 50);
    };
    check();
  });
}

/**
 * The rear camera for scanning a bill. `attach` is a ref callback for the `<video>` element; the
 * stream is stopped when the component unmounts, so the camera light never stays on.
 * Nothing is recorded or stored: `capture` returns one still image in memory.
 */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  /** Bumped by every start and stop, so a stream that arrives after a newer call is released at once. */
  const attemptRef = useRef(0);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const attach = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      void el.play().catch(() => undefined);
    }
  }, []);

  const stop = useCallback(() => {
    attemptRef.current++; // cancels a start that is still waiting for the camera
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus("idle");
  }, []);

  const start = useCallback(async () => {
    if (streamRef.current) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("This device or browser cannot open the camera here.");
      setStatus("unavailable");
      return;
    }
    setError(null);
    setStatus("starting");
    const attempt = ++attemptRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      if (attempt !== attemptRef.current) {
        // Closed (or restarted) while the camera was opening: release this one so its light goes off.
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        void video.play().catch(() => undefined);
        await whenFrameReady(video);
        if (attempt !== attemptRef.current) return;
      }
      setStatus("ready");
    } catch (e) {
      if (attempt !== attemptRef.current) return;
      const name = errorName(e);
      if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
        setError("Camera access was not allowed.");
        setStatus("denied");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
        setError("No camera was found on this device.");
        setStatus("unavailable");
      } else {
        setError(e instanceof Error && e.message ? e.message : "The camera could not be started.");
        setStatus("error");
      }
    }
  }, []);

  /** One still image. Uses the camera's full-resolution photo mode when it has one. */
  const capture = useCallback(async (): Promise<Blob | null> => {
    const stream = streamRef.current;
    const video = videoRef.current;
    if (!stream || !video) return null;

    const Ctor = (window as unknown as { ImageCapture?: ImageCaptureCtor }).ImageCapture;
    const track = stream.getVideoTracks()[0];
    if (Ctor && track) {
      try {
        return await new Ctor(track).takePhoto();
      } catch {
        // Fall through to a frame grab.
      }
    }
    if (!video.videoWidth || !video.videoHeight) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92));
  }, []);

  useEffect(() => stop, [stop]);

  return { attach, videoRef, status, error, start, stop, capture };
}
