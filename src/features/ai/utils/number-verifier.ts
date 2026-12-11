/**
 * Checks that numbers in a model answer come from the data it was given.
 * Small models are unreliable at arithmetic, so any figure that is not in the
 * supplied facts (or the user's own question) is flagged as unsupported.
 */

export interface NumberVerification {
  ok: boolean;
  /** Numbers in the answer that were not found in the allowed set. */
  unsupported: number[];
}

const NUMBER_PATTERN =
  /(?<![\w.])[-+]?(?:[₹$€£]\s?)?\d+(?:,\d{2,3})*(?:\.\d+)?(?:\s?(?:k|m|lakhs?|crores?|%)(?![a-z]))?/gi;

function toNumber(raw: string): number | null {
  const lower = raw.toLowerCase().trim();
  const suffix = /(k|m|lakhs?|crores?|%)$/.exec(lower)?.[1];
  const body = lower.replace(/(k|m|lakhs?|crores?|%)$/, "").replace(/[₹$€£,\s+]/g, "");
  const value = Number.parseFloat(body);
  if (!Number.isFinite(value)) return null;
  const mult =
    suffix === "k" ? 1_000
    : suffix === "m" ? 1_000_000
    : suffix?.startsWith("lakh") ? 100_000
    : suffix?.startsWith("crore") ? 10_000_000
    : 1;
  return value * mult;
}

/** Numbers worth checking: ignores small bare integers (counts, list numbers) and calendar years. */
export function extractNumbers(text: string): number[] {
  const out: number[] = [];
  for (const match of text.matchAll(NUMBER_PATTERN)) {
    const raw = match[0];
    const value = toNumber(raw);
    if (value === null) continue;
    const decorated = /[₹$€£%]|k$|m$|lakh|crore|\./i.test(raw);
    const abs = Math.abs(value);
    if (!decorated && Number.isInteger(value) && abs <= 10) continue;
    if (!decorated && Number.isInteger(value) && abs >= 1900 && abs <= 2100) continue;
    out.push(value);
  }
  return out;
}

function matches(a: number, b: number): boolean {
  const x = Math.abs(a);
  const y = Math.abs(b);
  if (x === y) return true;
  // Allow rounding to the unit and to the nearest 1 percent of the figure.
  return Math.abs(x - y) <= Math.max(0.5, y * 0.01);
}

/**
 * @param answer  Text produced by the model.
 * @param sources Texts whose numbers are allowed (the facts block, the user's question).
 */
export function verifyNumbers(answer: string, ...sources: string[]): NumberVerification {
  const allowed = sources.flatMap((s) => extractNumbers(s));
  const unsupported = extractNumbers(answer).filter(
    (value) => !allowed.some((known) => matches(value, known)),
  );
  return { ok: unsupported.length === 0, unsupported };
}
