let pen: CanvasRenderingContext2D | null = null;

/** Width of one line of the app's bold display type (tracked in by .04em), in ems of its own size. */
export function emWidth(text: string): number {
  if (typeof document === "undefined") return text.length * 0.55;
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return text.length * 0.55;
  pen.font = `700 100px ${getComputedStyle(document.body).fontFamily}`;
  return pen.measureText(text).width / 100 - text.length * 0.04;
}

/** Type size for a title of any length: `max`, or as much smaller as it takes to fit `lines` lines of `max` into `width`. */
export function fitTitle(text: string, { max, width, lines }: { max: number; width: number; lines: number }): number {
  const longestWord = Math.max(...text.split(/\s+/).map(emWidth));
  // Wrapped lines end up about 70% full.
  const byArea = Math.sqrt((width * max * lines * 0.7) / emWidth(text));
  return Math.min(max, width / (longestWord + 0.05), byArea);
}
