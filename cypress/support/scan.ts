/**
 * A fake camera for the scanner specs: `getUserMedia` returns a canvas stream that draws a
 * printed-bill-like pattern, which the test can make dark, blurry or washed out while the scanner
 * is open. Counts how often the stream is stopped, so tests can check the camera is released.
 */
export type FakeCameraMode = "good" | "dark" | "blurry" | "glare" | "deny" | "none";

export interface FakeCameraWindow extends Window {
  __cameraMode?: FakeCameraMode;
  __cameraStarts?: number;
  __cameraStops?: number;
}

export function installFakeCamera(win: Window, initial: FakeCameraMode = "good") {
  const w = win as FakeCameraWindow;
  w.__cameraMode = initial;
  w.__cameraStarts = 0;
  w.__cameraStops = 0;

  // Deterministic "glyphs": the same pattern every frame, so a still frame has no motion.
  let seed = 7;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const glyphs: [number, number, number][] = [];
  for (let row = 0; row < 26; row++) {
    let x = 40;
    while (x < 600) {
      const run = 3 + Math.floor(rand() * 9);
      if (rand() < 0.6) glyphs.push([x, 30 + row * 12, run]);
      x += run + 2;
    }
  }

  Object.defineProperty(w.navigator, "mediaDevices", {
    configurable: true,
    value: {
      async getUserMedia() {
        const mode = w.__cameraMode;
        if (mode === "deny") throw new DOMException("Permission denied", "NotAllowedError");
        if (mode === "none") throw new DOMException("Requested device not found", "NotFoundError");
        const canvas = w.document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext("2d")!;
        // The pattern is drawn once into a hidden canvas; each frame only copies it (blurred when
        // asked), because blurring every glyph separately made the page crawl.
        const base = w.document.createElement("canvas");
        base.width = 640;
        base.height = 360;
        const bctx = base.getContext("2d")!;
        bctx.fillStyle = "#e1e1e1";
        bctx.fillRect(0, 0, 640, 360);
        bctx.fillStyle = "#2d2d2d";
        for (const [x, y, len] of glyphs) bctx.fillRect(x, y, len, 5);
        const draw = () => {
          const m = w.__cameraMode;
          ctx.filter = m === "blurry" ? "blur(3px)" : "none";
          ctx.drawImage(base, 0, 0);
          ctx.filter = "none";
          if (m === "dark") {
            ctx.fillStyle = "rgba(0,0,0,0.82)";
            ctx.fillRect(0, 0, 640, 360);
          }
          if (m === "glare") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, 640, 250);
          }
        };
        // frameRate 0: a frame is emitted only when asked, right after each draw, so the video gets
        // frames promptly and the tests do not depend on the browser's capture timer.
        const stream = canvas.captureStream(0);
        const videoTrack = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
        const paint = () => {
          draw();
          videoTrack.requestFrame?.();
        };
        paint();
        const timer = w.setInterval(paint, 80);
        w.__cameraStarts = (w.__cameraStarts ?? 0) + 1;
        for (const track of stream.getTracks()) {
          const stop = track.stop.bind(track);
          track.stop = () => {
            w.clearInterval(timer);
            w.__cameraStops = (w.__cameraStops ?? 0) + 1;
            stop();
          };
        }
        return stream;
      },
    },
  });
}

/** The OCR reader the app looks for on `window` (see TEST_OCR_KEY in src/features/ai/utils/ocr.ts). */
const TEST_OCR_KEY = "__PULSE_OCR_TEST_READER__";

export interface FakeOcrOptions {
  /** What the "photo" says. */
  text: string;
  /** How long reading takes. Stopping during this time rejects like the real reader. */
  delayMs?: number;
  /** Makes reading fail. */
  fail?: boolean;
}

export interface FakeOcrWindow extends Window {
  __ocrCalls?: number;
  __ocrImageBytes?: number;
}

/** Stands in for the on-device text reader, so specs control what a bill photo "says". */
export function installFakeOcr(win: Window, options: FakeOcrOptions) {
  const w = win as FakeOcrWindow;
  w.__ocrCalls = 0;
  (w as unknown as Record<string, unknown>)[TEST_OCR_KEY] = (image: Blob, onProgress: (f: number) => void, signal: AbortSignal) =>
    new Promise<string>((resolve, reject) => {
      w.__ocrCalls = (w.__ocrCalls ?? 0) + 1;
      w.__ocrImageBytes = image.size;
      onProgress(0.5);
      const timer = setTimeout(() => (options.fail ? reject(new Error("engine failed")) : resolve(options.text)), options.delayMs ?? 50);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new DOMException("Reading was stopped.", "AbortError"));
      });
    });
}
