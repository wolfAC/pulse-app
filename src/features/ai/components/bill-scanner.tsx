"use client";

import { Camera, Check, CircleHelp, Image as ImageIcon, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { useCamera } from "../hooks/use-camera";
import { useFrameQuality } from "../hooks/use-frame-quality";
import type { FrameMetrics } from "../utils/frame-quality";

/** How long the frame must stay good before the scanner takes the photo by itself. */
export const AUTO_CAPTURE_MS = 700;

export const SCAN_TIPS: { title: string; detail: string }[] = [
  { title: "Lay the bill flat", detail: "Use a plain, darker surface and smooth out any creases." },
  { title: "Use bright, even light", detail: "Avoid your own shadow and shiny reflections on the paper." },
  { title: "Fill the frame", detail: "Show the shop name, the date and the Total inside the outline." },
  { title: "Hold the phone parallel", detail: "Keep the text running straight, left to right, not at an angle." },
  { title: "Keep still", detail: "Hold steady until the outline turns green. It takes the photo for you." },
  { title: "One bill at a time", detail: "For a long receipt, photograph the part with the Total and the date." },
  { title: "Faded receipt?", detail: "Use good light and do not point a flash straight at it." },
];

/** What is being photographed: it changes the tips and the wording, nothing else. */
export type ScannerKind = "bill" | "prescription";

export const PRESCRIPTION_TIPS: { title: string; detail: string }[] = [
  { title: "Printed prescriptions only", detail: "Handwriting can't be read reliably, so it isn't supported. Ask the clinic or pharmacy for a printed copy." },
  { title: "Lay it flat", detail: "Use a plain, darker surface and smooth out any folds." },
  { title: "Use bright, even light", detail: "Avoid your own shadow and shiny reflections on the paper." },
  { title: "Show the medicine lines", detail: "Fit the medicine names, doses and how often to take them inside the outline." },
  { title: "Hold the phone parallel", detail: "Keep the text running straight, left to right, not at an angle." },
  { title: "Keep still", detail: "Hold steady until the outline turns green. It takes the photo for you." },
  { title: "One page at a time", detail: "For a longer prescription, photograph each page separately." },
];

const COPY: Record<ScannerKind, { label: string; tipsTitle: string; tips: { title: string; detail: string }[]; aim: string; noCamera: string; alt: string }> = {
  bill: {
    label: "Scan a bill",
    tipsTitle: "How to take a good photo of a bill",
    tips: SCAN_TIPS,
    aim: "Aim at the bill.",
    noCamera: "You can still add a photo of the bill with one of the options below.",
    alt: "The photo of the bill",
  },
  prescription: {
    label: "Scan a prescription",
    tipsTitle: "How to take a good photo of a printed prescription",
    tips: PRESCRIPTION_TIPS,
    aim: "Aim at the printed prescription.",
    noCamera: "You can still add a photo of the prescription with one of the options below.",
    alt: "The photo of the prescription",
  },
};

interface BillScannerProps {
  /** Bills by default. */
  kind?: ScannerKind;
  open: boolean;
  /** True once the person has seen the tips; they are shown first otherwise. */
  tipsSeen: boolean;
  onTipsSeen: () => void;
  onCancel: () => void;
  /** The photo the person chose to use. `metrics` describe the live frame it was taken from, if any. */
  onCapture: (image: Blob, metrics: FrameMetrics | null) => void;
}

type Step = "tips" | "camera" | "review";

/**
 * Presentational: guides the person to a good photo of a bill (tips, live hints, auto-capture,
 * review). The page decides what happens with the photo. It is rebuilt each time it opens
 * (the wrapper only renders the inner screen while open), so state and the camera always reset.
 */
export function BillScanner(props: BillScannerProps) {
  if (!props.open || typeof document === "undefined") return null;
  // Portalled to <body>: inside the page, a parent stacking context would trap it
  // beneath the bottom nav.
  return createPortal(<ScannerScreen {...props} />, document.body);
}

function ScannerScreen({ kind = "bill", tipsSeen, onTipsSeen, onCancel, onCapture }: BillScannerProps) {
  const copy = COPY[kind];
  const [step, setStep] = useState<Step>(tipsSeen ? "camera" : "tips");
  const [autoCapture, setAutoCapture] = useState(true);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string; metrics: FrameMetrics | null } | null>(null);
  const camera = useCamera();
  const { start, stop, capture, attach, videoRef, status, error } = camera;
  const quality = useFrameQuality(videoRef, step === "camera" && status === "ready");
  const capturing = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  useEffect(() => {
    if (step === "camera") void start();
    else stop();
  }, [step, start, stop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // The preview URL is revoked when the photo is replaced or the scanner closes.
  useEffect(() => {
    const url = photo?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo?.url]);

  const showPhoto = useCallback((blob: Blob, metrics: FrameMetrics | null) => {
    setPhoto({ blob, url: URL.createObjectURL(blob), metrics });
    setStep("review");
  }, []);

  const shoot = useCallback(async () => {
    if (capturing.current || status !== "ready") return;
    capturing.current = true;
    const metrics = quality.verdict?.metrics ?? null;
    try {
      const blob = await capture();
      if (blob) showPhoto(blob, metrics);
    } finally {
      capturing.current = false;
    }
  }, [capture, quality.verdict, showPhoto, status]);

  // Take the photo by itself once the frame has been good for a moment.
  useEffect(() => {
    if (step === "camera" && autoCapture && quality.steadyMs >= AUTO_CAPTURE_MS) void shoot();
  }, [step, autoCapture, quality.steadyMs, shoot]);

  const onFile = (file: File | undefined) => {
    if (file) showPhoto(file, null);
  };

  const noCamera = status === "denied" || status === "unavailable" || status === "error";
  const hint = quality.verdict;
  const good = hint?.ok === true;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={copy.label}
      data-cy="bill-scanner"
      data-cy-kind={kind}
      data-cy-step={step}
      className="plate on-pale fixed inset-0 z-100 flex flex-col outline-none md:left-auto md:w-110"
    >
      <header className="plate on-blue shrink-0 px-5 pt-[calc(env(safe-area-inset-top)+0.25rem)] pb-9 [clip-path:polygon(0_0,100%_0,100%_100%,calc(50%-1rem)_100%,calc(50%+1rem)_calc(100%-1.75rem),0_calc(100%-1.75rem))]">
        <div className="-mx-2.5 flex justify-between">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Tips for a good photo"
            data-cy="scan-help"
            disabled={step === "tips"}
            onClick={() => setStep("tips")}
          >
            <CircleHelp aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Close scanner" data-cy="scan-close" onClick={onCancel}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <h2 className="text-[2.5rem] leading-none font-bold tracking-[-0.055em] text-balance">
          {step === "tips" ? copy.tips[kind === "bill" ? 0 : 1].title : step === "camera" ? copy.label : "Can you read it?"}
        </h2>
      </header>

      {step === "tips" && (
        <div className="flex min-h-0 flex-1 flex-col" data-cy="scan-tips">
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5">
            <p className="sr-only">{copy.tipsTitle}</p>
            <ol>
              {copy.tips.map((tip) => (
                <li key={tip.title} className="border-b border-border py-3" data-cy="scan-tip">
                  <span className="block text-[1.0625rem] font-semibold">{tip.title}</span>
                  <span className="block text-[0.9375rem] text-muted-foreground">{tip.detail}</span>
                </li>
              ))}
            </ol>
            <p className="py-3 text-[0.9375rem] text-muted-foreground">
              The photo is read on this device and is not uploaded or saved. Only the details you confirm are kept.
            </p>
          </div>
          <div className="shrink-0 px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              size="lg"
              className="flex w-full"
              icon={<Camera aria-hidden="true" />}
              data-cy="scan-tips-done"
              onClick={() => {
                if (!tipsSeen) onTipsSeen();
                setStep("camera");
              }}
            >
              Open the camera
            </Button>
          </div>
        </div>
      )}

      {step === "camera" && (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <video
              ref={attach}
              playsInline
              muted
              autoPlay
              className="absolute inset-0 size-full object-cover"
              data-cy="scan-video"
            />
            {status === "ready" && (
              <div
                className={cn(
                  "pointer-events-none absolute inset-x-[6%] inset-y-[8%] border-4 transition-colors",
                  "shadow-[0_0_0_9999px_rgba(5,10,24,0.55)]",
                  good ? "border-primary" : "border-white",
                )}
                data-cy="scan-frame"
                data-hint={hint?.hint ?? "starting"}
              />
            )}
            {status === "starting" && (
              <p className="absolute inset-x-0 top-1/2 text-center text-muted-foreground" data-cy="scan-starting">
                Opening the camera…
              </p>
            )}
            {noCamera && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center" data-cy="scan-no-camera">
                <p className="text-xl font-bold">{error ?? "The camera is not available."}</p>
                <p className="text-muted-foreground">
                  {status === "denied"
                    ? "You can allow camera access in your device settings, or use one of the options below."
                    : copy.noCamera}
                </p>
              </div>
            )}
          </div>

          <div className="shrink-0 space-y-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {kind === "prescription" && (
              <p className="bg-tint px-3 py-2 text-center text-[0.9375rem]" data-cy="scan-printed-only">
                Printed prescriptions only. Handwriting can&apos;t be read.
              </p>
            )}
            {status === "ready" && (
              <div className="space-y-1.5">
                <p
                  className="text-center text-[1.0625rem] font-semibold"
                  role="status"
                  aria-live="polite"
                  data-cy="scan-hint"
                >
                  {hint?.message ?? copy.aim}
                </p>
                <div className="mx-auto h-1.5 w-40 bg-tint" aria-hidden="true">
                  <div
                    className="h-full bg-primary transition-[width]"
                    style={{ width: `${autoCapture ? Math.min(100, (quality.steadyMs / AUTO_CAPTURE_MS) * 100) : 0}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <FilePick
                label="Gallery"
                dataCy="scan-gallery"
                icon={<ImageIcon className="size-5" aria-hidden="true" />}
                onFile={onFile}
              />
              <button
                type="button"
                aria-label="Take photo"
                data-cy="scan-shutter"
                disabled={status !== "ready"}
                onClick={() => void shoot()}
                className="flex size-16 cursor-pointer items-center justify-center border-4 border-current disabled:opacity-40"
              >
                <span className="size-12 bg-current" />
              </button>
              <FilePick
                label="Phone camera"
                dataCy="scan-system-camera"
                capture
                icon={<Camera className="size-5" aria-hidden="true" />}
                onFile={onFile}
              />
            </div>

            {status === "ready" && (
              <label className="flex items-center justify-center gap-2 text-[0.9375rem] text-muted-foreground">
                <Switch checked={autoCapture} onCheckedChange={setAutoCapture} data-cy="scan-auto" aria-label="Take the photo automatically" />
                Take the photo automatically
              </label>
            )}
          </div>
        </div>
      )}

      {step === "review" && photo && (
        <div className="flex min-h-0 flex-1 flex-col" data-cy="scan-review">
          <div className="relative min-h-0 flex-1">
            {/* A local blob preview, never optimised or uploaded. */}
            <img src={photo.url} alt={copy.alt} className="absolute inset-0 size-full object-contain" data-cy="scan-preview" />
          </div>
          <div className="shrink-0 space-y-2 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="text-center text-[0.9375rem] text-muted-foreground">Can you read the shop, the date and the Total? If not, take it again.</p>
            <Button size="lg" className="flex w-full" icon={<Check aria-hidden="true" />} data-cy="scan-use" onClick={() => onCapture(photo.blob, photo.metrics)}>
              Use photo
            </Button>
            <Button variant="ghost" className="flex w-full" data-cy="scan-retake" onClick={() => { setPhoto(null); setStep("camera"); }}>
              <RotateCcw className="size-4" aria-hidden="true" /> Take it again
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilePick({
  label,
  icon,
  dataCy,
  capture,
  onFile,
}: {
  label: string;
  icon: React.ReactNode;
  dataCy: string;
  /** Opens the phone's own camera app instead of the gallery. */
  capture?: boolean;
  onFile: (file: File | undefined) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        {...(capture ? { capture: "environment" as const } : {})}
        className="hidden"
        data-cy={`${dataCy}-input`}
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        data-cy={dataCy}
        onClick={() => ref.current?.click()}
        className="flex w-20 cursor-pointer flex-col items-center gap-1 text-[0.8125rem]"
      >
        <span className="flex size-11 items-center justify-center bg-tint">{icon}</span>
        {label}
      </button>
    </>
  );
}
