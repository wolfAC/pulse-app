/**
 * Reads the text on a bill photo, on this device. Tesseract.js runs its recognition in its own Web
 * Worker (the page only sends the picture and gets progress and text back), with the worker script,
 * the WebAssembly core and the English data all served from `public/ocr`, so nothing is downloaded from
 * a CDN and nothing leaves the device. The picture lives in memory only and is never stored.
 */

/** How to read: `passes: 2` reads the photo twice (see `readBillText`) for prescriptions, where a missed row matters. */
export interface ReadOptions {
  passes?: 1 | 2;
}

/** Between the texts of the passes when `passes` is 2. */
export const OCR_PASS_SEPARATOR = "\f";

/** Reads the text of a photo. `onProgress` gets 0 to 1; aborting the signal stops the work. */
export type BillReader = (image: Blob, onProgress: (fraction: number) => void, signal: AbortSignal, options?: ReadOptions) => Promise<string>;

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

/** Prescriptions are enlarged until their short edge is about this, so small print has enough pixels. */
export const OCR_RX_SHORT_EDGE = 1600;
const OCR_RX_MAX_LONG_EDGE = 3600;
const OCR_RX_MAX_PIXELS = 8_000_000;

/** The second prescription pass is read this much larger, since a different size reads different words right. */
export const OCR_RX_SECOND_PASS_SCALE = 1.5;

/**
 * The size to draw a prescription at: its short edge near `shortEdge` (a phone screenshot 828 px wide is enlarged
 * about 2x, a 1656 px page is hardly shrunk), never past 3600 px on the long edge or 8 million pixels.
 */
export function scaleForOcr(width: number, height: number, shortEdge: number = OCR_RX_SHORT_EDGE): { width: number; height: number } {
  const short = Math.max(1, Math.min(width, height));
  const long = Math.max(width, height, 1);
  const scale = Math.min(shortEdge / short, OCR_RX_MAX_LONG_EDGE / long, Math.sqrt(OCR_RX_MAX_PIXELS / Math.max(1, width * height)));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Pages darker than this on average (dark-mode screenshots) are read inverted first. Photos on a dark desk stay above it. */
export const DARK_PAGE_LUMA = 60;

/** The average brightness (0 to 255) of RGBA pixels. */
export function meanLuminance(rgba: Uint8ClampedArray): number {
  const pixels = rgba.length / 4;
  if (pixels === 0) return 255;
  let sum = 0;
  for (let i = 0; i < pixels; i++) {
    const o = i * 4;
    sum += 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
  }
  return sum / pixels;
}

/** Flips light and dark of RGBA pixels in place (white text on black becomes black on white, and back). */
export function invertGray(rgba: Uint8ClampedArray): void {
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 255 - rgba[i];
    rgba[i + 1] = 255 - rgba[i + 1];
    rgba[i + 2] = 255 - rgba[i + 2];
  }
}

export interface OcrWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/**
 * Puts the words back into rows by where they sit on the page, left to right, whichever way the engine grouped
 * them. A table cell then stays on one line with the cells beside it ("DOLO  1 week(s)  1 - 0 - 1  After food").
 */
export function rowsFromWords(words: OcrWord[]): string {
  const items = words
    .map((w) => ({ text: w.text.trim(), x0: w.bbox.x0, x1: w.bbox.x1, cy: (w.bbox.y0 + w.bbox.y1) / 2, h: Math.max(1, w.bbox.y1 - w.bbox.y0) }))
    .filter((w) => w.text)
    .sort((a, b) => a.cy - b.cy);
  const rows: { cy: number; h: number; items: typeof items }[] = [];
  for (const item of items) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(item.cy - row.cy) <= 0.45 * Math.max(row.h, item.h)) {
      row.items.push(item);
      const n = row.items.length;
      row.cy += (item.cy - row.cy) / n;
      row.h += (item.h - row.h) / n;
    } else {
      rows.push({ cy: item.cy, h: item.h, items: [item] });
    }
  }
  return rows
    .map((row) => {
      const sorted = [...row.items].sort((a, b) => a.x0 - b.x0);
      return sorted.reduce((line, w, i) => (i === 0 ? w.text : `${line}${w.x0 - sorted[i - 1].x1 > row.h * 2 ? "   " : " "}${w.text}`), "");
    })
    .join("\n");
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

/**
 * The picture, ready for the engine: one canvas for a bill, two for a prescription. The second has light and dark
 * swapped and is drawn larger, so a page the engine reads badly one way gets a second chance a different way.
 * A very dark page (a dark-mode screenshot) goes first inverted, so the first read is dark text on light.
 */
async function prepare(image: Blob, passes: 1 | 2): Promise<HTMLCanvasElement[]> {
  const bitmap = await createImageBitmap(image);
  try {
    const render = (size: { width: number; height: number }, flip: boolean | null) => {
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("This device can't prepare the photo.");
      ctx.drawImage(bitmap, 0, 0, size.width, size.height);
      const data = ctx.getImageData(0, 0, size.width, size.height);
      const dark = meanLuminance(data.data) < DARK_PAGE_LUMA;
      enhanceForOcr(data.data);
      if (flip === null ? passes === 2 && dark : flip) invertGray(data.data);
      ctx.putImageData(data, 0, 0);
      return { canvas, dark };
    };
    if (passes === 1) return [render(fitWithin(bitmap.width, bitmap.height), null).canvas];
    const first = render(scaleForOcr(bitmap.width, bitmap.height), null);
    // The second pass is the opposite polarity of the first, at a larger size.
    const second = render(scaleForOcr(bitmap.width, bitmap.height, OCR_RX_SHORT_EDGE * OCR_RX_SECOND_PASS_SCALE), !first.dark);
    return [first.canvas, second.canvas];
  } finally {
    bitmap.close();
  }
}

interface OcrBlock {
  paragraphs: { lines: { words: OcrWord[] }[] }[];
}
const wordsOf = (blocks: OcrBlock[] | null | undefined): OcrWord[] =>
  (blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)));

const aborted = () => new DOMException("Reading was stopped.", "AbortError");

/** True when an error is the user stopping the read rather than a failure. */
export const isAbort = (e: unknown) => typeof e === "object" && e !== null && (e as { name?: unknown }).name === "AbortError";

/**
 * The real reader. The engine is loaded only now, so it costs nothing until a bill is scanned.
 * With `{ passes: 2 }` (prescriptions) the photo is read twice with one engine: first as it is, in the engine's own
 * reading order, then with light and dark swapped and every word put back into its row by position (which keeps a
 * table row on one line). The two texts come back joined by `OCR_PASS_SEPARATOR`.
 */
export const readBillText: BillReader = async (image, onProgress, signal, options) => {
  const test = typeof window === "undefined" ? undefined : (window as unknown as Record<string, unknown>)[TEST_OCR_KEY];
  if (typeof test === "function") return (test as BillReader)(image, onProgress, signal, options);

  if (signal.aborted) throw aborted();
  const passes = options?.passes === 2 ? 2 : 1;
  const canvases = await prepare(image, passes);
  if (signal.aborted) throw aborted();

  const { createWorker, PSM } = await import("tesseract.js");
  let pass = 0;
  const worker = await createWorker("eng", 1, {
    workerPath: OCR_PATHS.worker,
    corePath: OCR_PATHS.core,
    langPath: OCR_PATHS.lang,
    gzip: true,
    logger: (m) => {
      if (m.status === "recognizing text") onProgress((pass + m.progress) / passes);
    },
  });
  // A terminated worker never answers, so stopping races the read against the signal.
  const stop = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(aborted()), { once: true });
  });
  try {
    if (signal.aborted) throw aborted();
    await worker.setParameters({ preserve_interword_spaces: "1" });
    const texts: string[] = [];
    for (pass = 0; pass < passes; pass++) {
      if (pass === 1) await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      if (signal.aborted) throw aborted();
      const { data } = await Promise.race([worker.recognize(canvases[pass], {}, { text: true, blocks: pass === 1 }), stop]);
      const rows = pass === 1 ? rowsFromWords(wordsOf(data.blocks as OcrBlock[] | null)) : "";
      texts.push(rows || data.text);
    }
    return texts.join(OCR_PASS_SEPARATOR);
  } finally {
    void worker.terminate();
  }
};
