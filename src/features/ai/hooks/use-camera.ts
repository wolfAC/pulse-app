"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "starting" | "ready" | "denied" | "unavailable" | "error";

interface ImageCaptureLike {
  takePhoto(): Promise<Blob>;
}
type ImageCaptureCtor = new (track: MediaStreamTrack) => ImageCaptureLike;

const errorName = (e: unknown): string => (e instanceof DOMException || e instanceof Error ? e.name : "");

/**
 * The rear camera for scanning a bill. `attach` is a ref callback for the `<video>` element; the
 * stream is stopped when the component unmounts, so the camera light never stays on.
 * Nothing is recorded or stored: `capture` returns one still image in memory.
 */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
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
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setStatus("ready");
    } catch (e) {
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
