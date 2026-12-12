/**
 * Live checks on a camera frame while the person aims at a bill. Everything here is a pure function
 * on a small grayscale frame (a few hundred px wide), so it is cheap enough to run four times a second
 * and easy to test with synthetic images.
 *
 * The thresholds are PROVISIONAL: they are starting points and must be tuned on real bills and real
 * phone cameras (see the bill-scanner plan, phase 5).
 */

export interface FrameMetrics {
  /** Mean luma, 0 (black) to 255 (white). */
  brightness: number;
  /** Laplacian variance relative to the frame's contrast; low means soft focus or no text. */
  sharpness: number;
  /** Share of pixels that are blown out to white, 0 to 1. */
  glare: number;
  /** Mean absolute difference from the previous frame, 0 to 255; null for the first frame. */
  motion: number | null;
  /** Share of 8x8 blocks that contain ink on paper (so: how much of the frame is the bill), 0 to 1. */
  texture: number;
}

export type FrameHint = "ok" | "too_dark" | "glare" | "moving" | "too_small" | "blurry";

export interface FrameVerdict {
  ok: boolean;
  hint: FrameHint;
  /** Short instruction for the person holding the phone. */
  message: string;
  metrics: FrameMetrics;
}

export const FRAME_THRESHOLDS = {
  /** Below this mean luma the bill is too dark to read. */
  minBrightness: 60,
  /** A pixel at or above this counts as blown out. */
  glareLevel: 252,
  /** Above this share of blown-out pixels the frame is washed out or has a reflection. */
  maxGlare: 0.35,
  /** Above this frame-to-frame change the phone (or bill) is still moving. */
  maxMotion: 10,
  /** Below this share of detailed blocks the bill does not fill enough of the frame. */
  minTexture: 0.12,
  /** Below this normalised sharpness the text is out of focus. */
  minSharpness: 1.5,
  /** A block whose brightest and darkest pixels differ by this much holds ink on paper. */
  blockRange: 40,
  /** Frames with less contrast than this (variance) carry no text to judge. */
  minVariance: 25,
} as const;

export const HINT_MESSAGES: Record<FrameHint, string> = {
  ok: "Looks good. Hold still.",
  too_dark: "More light needed. Move to a brighter spot.",
  glare: "Too much glare. Tilt the bill or the phone to avoid reflections.",
  moving: "Hold still.",
  too_small: "Move closer so the bill fills the frame.",
  blurry: "Out of focus. Hold steady, or tap the screen to focus.",
};

/** RGBA pixels (a canvas `ImageData`) to one luma byte per pixel. */
export function rgbaToGray(rgba: ArrayLike<number>, width: number, height: number): Uint8Array {
  const gray = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = (rgba[p] * 299 + rgba[p + 1] * 587 + rgba[p + 2] * 114) / 1000;
  }
  return gray;
}

export function measureFrame(gray: Uint8Array, width: number, height: number, previous?: Uint8Array | null): FrameMetrics {
  const n = width * height;
  let sum = 0;
  let blown = 0;
  for (let i = 0; i < n; i++) {
    sum += gray[i];
    if (gray[i] >= FRAME_THRESHOLDS.glareLevel) blown++;
  }
  const brightness = sum / n;

  let sumSq = 0;
  for (let i = 0; i < n; i++) sumSq += (gray[i] - brightness) ** 2;
  const variance = sumSq / n;

  // Variance of the Laplacian over interior pixels, divided by the frame's own variance so a dim
  // or low-contrast frame is not mistaken for a blurry one.
  let lapSum = 0;
  let lapSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      lapSum += lap;
      lapSq += lap * lap;
      count++;
    }
  }
  const lapMean = lapSum / Math.max(count, 1);
  const lapVar = lapSq / Math.max(count, 1) - lapMean * lapMean;
  const sharpness = variance < FRAME_THRESHOLDS.minVariance ? 0 : lapVar / variance;

  // Share of 8x8 blocks holding ink on paper. Contrast range (not edge strength) is used so that a
  // blurry bill still counts as "the bill is here" and is reported as blurry, not as too small.
  let blocks = 0;
  let inked = 0;
  for (let by = 0; by + 8 <= height; by += 8) {
    for (let bx = 0; bx + 8 <= width; bx += 8) {
      let lo = 255;
      let hi = 0;
      for (let y = 0; y < 8; y++) {
        const row = (by + y) * width + bx;
        for (let x = 0; x < 8; x++) {
          const v = gray[row + x];
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      blocks++;
      if (hi - lo >= FRAME_THRESHOLDS.blockRange) inked++;
    }
  }
  const texture = blocks ? inked / blocks : 0;

  let motion: number | null = null;
  if (previous && previous.length === n) {
    let diff = 0;
    for (let i = 0; i < n; i++) diff += Math.abs(gray[i] - previous[i]);
    motion = diff / n;
  }

  return { brightness, sharpness, glare: blown / n, motion, texture };
}

/** Turns measurements into one instruction. The most actionable problem wins. */
export function judgeFrame(metrics: FrameMetrics): FrameVerdict {
  const t = FRAME_THRESHOLDS;
  let hint: FrameHint = "ok";
  if (metrics.brightness < t.minBrightness) hint = "too_dark";
  else if (metrics.glare > t.maxGlare) hint = "glare";
  else if (metrics.motion !== null && metrics.motion > t.maxMotion) hint = "moving";
  else if (metrics.texture < t.minTexture) hint = "too_small";
  else if (metrics.sharpness < t.minSharpness) hint = "blurry";
  return { ok: hint === "ok", hint, message: HINT_MESSAGES[hint], metrics };
}

/** Measures one grayscale frame (and its change from the previous one) and judges it. */
export function analyzeFrame(gray: Uint8Array, width: number, height: number, previous?: Uint8Array | null): FrameVerdict {
  return judgeFrame(measureFrame(gray, width, height, previous));
}
