// Pure-function tests for the live "am I holding the bill well?" checks, on synthetic frames.
import {
  analyzeFrame,
  FRAME_THRESHOLDS,
  HINT_MESSAGES,
  measureFrame,
  rgbaToGray,
} from "../../src/features/ai/utils/frame-quality";

const W = 160;
const H = 90;

/** Small seeded random generator, so the synthetic "text" is the same on every run. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paper (225) with lines of dark "glyphs" (45), like a printed bill filling the frame. */
function textFrame(seed = 1, region = { x0: 8, x1: W - 8, y0: 6, y1: H - 6 }): Uint8Array {
  const rand = rng(seed);
  const g = new Uint8Array(W * H).fill(225);
  for (let y = region.y0; y < region.y1; y++) {
    if (y % 8 < 2 || y % 8 > 5) continue;
    let x = region.x0;
    while (x < region.x1) {
      const run = 1 + Math.floor(rand() * 4);
      const ink = rand() < 0.55;
      for (let i = 0; i < run && x < region.x1; i++, x++) if (ink) g[y * W + x] = 45;
    }
  }
  return g;
}

function blur(src: Uint8Array, passes = 2): Uint8Array {
  let cur = src;
  for (let p = 0; p < passes; p++) {
    const out = new Uint8Array(cur.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let sum = 0;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy;
            const xx = x + dx;
            if (yy >= 0 && yy < H && xx >= 0 && xx < W) {
              sum += cur[yy * W + xx];
              n++;
            }
          }
        }
        out[y * W + x] = sum / n;
      }
    }
    cur = out;
  }
  return cur;
}

const scale = (src: Uint8Array, k: number) => src.map((v) => Math.round(v * k));
const shift = (src: Uint8Array, dx: number) => {
  const out = new Uint8Array(src.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = src[y * W + ((x - dx + W) % W)];
  return out;
};
const noisy = (src: Uint8Array, seed: number, amount = 3) => {
  const rand = rng(seed);
  return src.map((v) => Math.max(0, Math.min(255, Math.round(v + (rand() - 0.5) * 2 * amount))));
};
const show = (g: Uint8Array, prev?: Uint8Array) => JSON.stringify(measureFrame(g, W, H, prev));

describe("frame quality", () => {
  it("accepts a sharp, well-lit frame full of text", () => {
    const g = textFrame();
    const v = analyzeFrame(g, W, H);
    expect(v.hint, show(g)).to.equal("ok");
    expect(v.ok).to.equal(true);
    expect(v.message).to.equal(HINT_MESSAGES.ok);
  });

  it("still accepts it with ordinary camera noise between frames", () => {
    const base = textFrame(2);
    const v = analyzeFrame(noisy(base, 11), W, H, noisy(base, 12));
    expect(v.hint, show(noisy(base, 11), noisy(base, 12))).to.equal("ok");
  });

  it("accepts a dim but readable frame (contrast is judged relative to itself)", () => {
    const g = scale(textFrame(), 0.45);
    expect(analyzeFrame(g, W, H).hint, show(g)).to.equal("ok");
  });

  it("says more light is needed when the frame is dark", () => {
    const g = scale(textFrame(), 0.2);
    const v = analyzeFrame(g, W, H);
    expect(v.hint, show(g)).to.equal("too_dark");
    expect(v.message).to.contain("light");
  });

  it("flags glare when a large part is blown out", () => {
    const g = textFrame();
    g.fill(255, 0, W * 60); // the top two thirds are a reflection
    const v = analyzeFrame(g, W, H);
    expect(v.hint, show(g)).to.equal("glare");
  });

  it("says to hold still when the picture changed since the last frame", () => {
    const base = textFrame(3);
    const v = analyzeFrame(shift(base, 7), W, H, base);
    expect(v.hint, show(shift(base, 7), base)).to.equal("moving");
  });

  it("says to move closer when the bill covers only a small part of the frame", () => {
    const g = textFrame(4, { x0: 8, x1: 40, y0: 6, y1: 22 });
    const v = analyzeFrame(g, W, H);
    expect(v.hint, show(g)).to.equal("too_small");
    expect(analyzeFrame(new Uint8Array(W * H).fill(215), W, H).hint).to.equal("too_small"); // an empty table
  });

  it("says the picture is out of focus when the text is smeared", () => {
    const g = blur(textFrame(5), 2);
    const v = analyzeFrame(g, W, H);
    expect(v.hint, show(g)).to.equal("blurry");
  });

  it("reports the most urgent problem first (dark beats blurry beats nothing else)", () => {
    const g = blur(scale(textFrame(6), 0.2), 2);
    expect(analyzeFrame(g, W, H).hint).to.equal("too_dark");
  });

  it("never reports a first frame as moving", () => {
    expect(measureFrame(textFrame(), W, H).motion).to.equal(null);
  });

  it("converts RGBA pixels to luma", () => {
    const rgba = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255]);
    const gray = rgbaToGray(rgba, 2, 2);
    expect(Array.from(gray)).to.deep.equal([255, 0, 76, 149]);
  });

  it("keeps the thresholds in one place", () => {
    expect(FRAME_THRESHOLDS.minBrightness).to.be.greaterThan(0);
    expect(FRAME_THRESHOLDS.maxGlare).to.be.lessThan(1);
  });
});
