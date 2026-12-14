/**
 * Reads the text on a bill photo, on this device. Tesseract.js runs its recognition in its own Web
 * Worker (the page only sends the picture and gets progress and text back), with the worker script,
 * the WebAssembly core and the English data all served from `public/ocr`, so nothing is downloaded from
 * a CDN and nothing leaves the device. The picture lives in memory only and is never stored.
 */

/** Reads the text of a photo. `onProgress` gets 0 to 1; aborting the signal stops the work. */
export type BillReader = (image: Blob, onProgress: (fraction: number) => void, signal: AbortSignal) => Promise<string>;

/** E2E tests may put a stand-in reader here instead of running the real engine. */
export const TEST_OCR_KEY = "__PULSE_OCR_TEST_READER__";

/** Where the engine's files are served from (see public/ocr). */
export const OCR_PATHS = { worker: "/ocr/worker.min.js", core: "/ocr", lang: "/ocr/lang" } as const;

/** Photos are shrunk to this long edge: sharp enough for receipt text, small enough to read in seconds. */
export const OCR_MAX_EDGE = 1600;

/** The size to draw a `width` x `height` picture at so its long edge is at most `max` (never enlarged). */
export function fitWithin(width: number, height: number, max: number = OCR_MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Turns RGBA pixels into high-contrast gray, in place: the darkest 1% maps to black and the lightest
 * 1% to white, so faded thermal paper and dim light read better. A picture with almost no range is left gray.
 */
export function enhanceForOcr(rgba: Uint8ClampedArray): void {
  const pixels = rgba.length / 4;
  const histogram = new Uint32Array(256);
  for (let i = 0; i < pixels; i++) {
    const o = i * 4;
    const gray = Math.round(0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]);
    rgba[o] = rgba[o + 1] = rgba[o + 2] = gray;
    histogram[gray]++;
  }
  const edge = Math.max(1, Math.floor(pixels * 0.01));
  let low = 0;
  let seen = 0;
  while (low < 255 && seen + histogram[low] <= edge) seen += histogram[low++];
  let high = 255;
  seen = 0;
  while (high > 0 && seen + histogram[high] <= edge) seen += histogram[high--];
  if (high - low < 24) return;
  const span = high - low;
  for (let i = 0; i < pixels; i++) {
    const o = i * 4;
    const v = Math.max(0, Math.min(255, Math.round(((rgba[o] - low) / span) * 255)));
    rgba[o] = rgba[o + 1] = rgba[o + 2] = v;
  }
}

async function prepare(image: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(image);
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("This device can't prepare the photo.");
    ctx.drawImage(bitmap, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height);
    enhanceForOcr(data.data);
    ctx.putImageData(data, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
}

const aborted = () => new DOMException("Reading was stopped.", "AbortError");

/** True when an error is the user stopping the read rather than a failure. */
export const isAbort = (e: unknown) => typeof e === "object" && e !== null && (e as { name?: unknown }).name === "AbortError";

/** The real reader. The engine is loaded only now, so it costs nothing until a bill is scanned. */
export const readBillText: BillReader = async (image, onProgress, signal) => {
  const test = typeof window === "undefined" ? undefined : (window as unknown as Record<string, unknown>)[TEST_OCR_KEY];
  if (typeof test === "function") return (test as BillReader)(image, onProgress, signal);

  if (signal.aborted) throw aborted();
  const canvas = await prepare(image);
  if (signal.aborted) throw aborted();

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: OCR_PATHS.worker,
    corePath: OCR_PATHS.core,
    langPath: OCR_PATHS.lang,
    gzip: true,
    logger: (m) => {
      if (m.status === "recognizing text") onProgress(m.progress);
    },
  });
  // A terminated worker never answers, so stopping races the read against the signal.
  const stop = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(aborted()), { once: true });
  });
  try {
    if (signal.aborted) throw aborted();
    await worker.setParameters({ preserve_interword_spaces: "1" });
    const { data } = await Promise.race([worker.recognize(canvas), stop]);
    return data.text;
  } finally {
    void worker.terminate();
  }
};
