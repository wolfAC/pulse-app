/**
 * Reads a bill from OCR text with plain code. OCR is noisy, so nothing here is final: the amount
 * and the date come back as ranked candidates the user can switch between, and the draft card
 * still needs a confirm. No model is involved, so a number that is not on the bill can never appear.
 */
import type { CalcRow } from "../calc/spec";
import { draftFromFields, toLocalDate, type DraftOptions, type TransactionDraft } from "./transaction-draft";

export interface AmountCandidate {
  value: number;
  /** The bill line it came from, for showing "Total 1,234.00". */
  line: string;
  /** The label that made it a likely total (for example "grand total"), if any. */
  keyword: string | null;
  score: number;
}

export interface DateCandidate {
  /** YYYY-MM-DD */
  date: string;
  line: string;
  score: number;
}

export interface ParsedBill {
  /** Best first. Empty when no amount was found. */
  amounts: AmountCandidate[];
  /** Best first. Empty when no date was found. */
  dates: DateCandidate[];
  merchant?: string;
  /** A credit note or refund: the money came back. */
  isRefund: boolean;
  /** How far to trust `amounts[0]`. "low" means ask the user to check the total. */
  confidence: "high" | "medium" | "low";
  /** Merchant and top lines without header words, for guessing a category. */
  categoryHint: string;
}

export interface BillOptions {
  /** Defaults to now; a parameter so tests do not depend on the clock. */
  now?: Date;
  /** Read 03/04/2026 as 3 April (true, the default for India) or March 4. */
  dayFirst?: boolean;
}

const MAX_AMOUNT = 10_000_000;

/* ------------------------------- lines ------------------------------- */

function toLines(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[|_~`]+/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Fixes letters OCR commonly reads for digits, but only inside tokens that are mostly digits. */
const swapLetters = (token: string) =>
  token.replace(/[Oo]/g, "0").replace(/[lI|]/g, "1").replace(/S/g, "5").replace(/B/g, "8");

function fixDigits(token: string): string {
  const digits = (token.match(/\d/g) ?? []).length;
  if (digits < 2 || digits / token.replace(/[.,]/g, "").length < 0.6) return token;
  return swapLetters(token);
}

/* ------------------------------- amounts ------------------------------ */

const STRONG_TOTAL =
  /grand\s*total|net\s*(?:amount\s*)?payable|amount\s*payable|total\s*payable|bill\s*amount|net\s*amount|amount\s*due|balance\s*due|total\s*due|invoice\s*total|net\s*total|total\s*amount|total\s*bill|amt\.?\s*payable|total\s*value/i;
const AMOUNT_LABEL = /\b(?:amount|amt|sale\s*amount|total\s*sale)\b(?!\s*in\s*words)/i;
const PLAIN_TOTAL = /(?<!sub\s?)(?<!sub-)\btotal\b/i;
const NOT_A_TOTAL_LINE =
  /sub\s*-?\s*total|total\s*(?:items?|qty|quantity|tax|gst|cgst|sgst|igst|discount|savings?|points|taxable|before)|taxable|cgst|sgst|igst|\bgst\b|\bvat\b|\bcess\b|discount|saving|round(?:ing)?\s*off|change\b|tendered|cash\s*(?:given|received|paid)|balance\s*(?:returned|refund)|\bpoints?\b|\bmrp\b|\bqty\b|\brate\b|\bprice\b|\bunit\b|\bweight\b|\bkg\b/i;
const PAID_LINE = /\b(?:paid|payment|upi|card|visa|mastercard|rupay|net\s*banking|wallet)\b/i;
const NOISE_LINE =
  /\b(?:gstin|gst\s*no|cin|fssai|pan|phone|ph|tel|mob|mobile|contact|invoice\s*no|bill\s*no|order\s*(?:id|no)|table|token|txn|transaction\s*id|ref(?:erence)?|utr|pin\s*code|pincode|hsn|batch|lic)\b/i;

/** A currency amount: 1,234.00 / 1,23,456 / 250 / ₹ 99.50. */
const AMOUNT_TOKEN = /(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?![\d])(\s*%)?/gi;

interface RawAmount {
  value: number;
  decorated: boolean;
}

/** "56.OO" is "56.00": repair number-shaped tokens only, so words and units ("1l") are left alone. */
function repairNumbers(line: string): string {
  return line
    .split(" ")
    .map((token) => {
      if (!/\d/.test(token) || !/^[\dOolISB|.,]+$/.test(token)) return token;
      const digits = (token.match(/\d/g) ?? []).length;
      return /[.,]/.test(token) || digits / token.length >= 0.6 ? swapLetters(token) : token;
    })
    .join(" ");
}

function amountsIn(line: string): RawAmount[] {
  const cleaned = repairNumbers(line).replace(/\b\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4}\b/g, " ").replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s?(?:am|pm)?\b/gi, " ");
  const out: RawAmount[] = [];
  for (const match of cleaned.matchAll(AMOUNT_TOKEN)) {
    if (match[2]) continue; // a percentage (GST 18%), not money
    const raw = fixDigits(match[1]);
    const digitsOnly = raw.replace(/[^\d]/g, "");
    const hasDecimals = /\.\d{1,2}$/.test(raw);
    if (!hasDecimals && digitsOnly.length >= 8) continue; // phone, invoice or account numbers
    const value = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(value) || value <= 0 || value > MAX_AMOUNT) continue;
    const decorated = hasDecimals || /(?:₹|rs\.?|inr)\s*$/i.test(match[0].slice(0, match[0].indexOf(match[1])));
    out.push({ value, decorated });
  }
  return out;
}

const roundMoney = (n: number) => Math.round(n * 100) / 100;

function findAmounts(lines: string[]): AmountCandidate[] {
  const found = new Map<number, AmountCandidate>();
  const add = (value: number, line: string, keyword: string | null, score: number) => {
    const key = roundMoney(value);
    const existing = found.get(key);
    // The same figure on two lines (Total and "Paid by card") is stronger evidence.
    if (existing) {
      existing.score = Math.max(existing.score, score) + 12;
      existing.keyword = existing.keyword ?? keyword;
      return;
    }
    found.set(key, { value: key, line, keyword, score });
  };

  lines.forEach((line, i) => {
    const position = Math.round((i / Math.max(lines.length - 1, 1)) * 20); // later lines score higher
    const strong = STRONG_TOTAL.exec(line);
    const plain = !strong && PLAIN_TOTAL.test(line) && !NOT_A_TOTAL_LINE.test(line);
    const labelled = !strong && !plain && AMOUNT_LABEL.test(line) && !NOT_A_TOTAL_LINE.test(line);
    const keyword = strong ? strong[0].toLowerCase() : plain ? "total" : labelled ? "amount" : null;
    const excluded = NOT_A_TOTAL_LINE.test(line) && !strong;
    const noisy = NOISE_LINE.test(line) && !keyword;

    let numbers = amountsIn(line);
    // "TOTAL" on one line and the figure on the next (columns split by OCR).
    if (keyword && numbers.length === 0 && lines[i + 1]) {
      const next = lines[i + 1];
      if (!NOT_A_TOTAL_LINE.test(next) && next.replace(/[^A-Za-z]/g, "").length <= 3) numbers = amountsIn(next);
    }
    if (noisy || numbers.length === 0) return;

    for (const n of numbers) {
      if (keyword) {
        // The total is usually the last figure on its line (Qty Rate Amount ... Total).
        const last = n === numbers[numbers.length - 1];
        add(n.value, line, keyword, (strong ? 100 : plain ? 70 : 55) + position + (n.decorated ? 5 : 0) + (last ? 3 : -3));
      } else if (!excluded) {
        const paid = PAID_LINE.test(line) && !/cash/i.test(line);
        add(n.value, line, null, (paid ? 22 : 0) + (n.decorated ? 8 : 0) + Math.min(position, 10));
      }
    }
  });

  return [...found.values()].sort((a, b) => b.score - a.score || b.value - a.value);
}

/* -------------------------------- dates ------------------------------- */

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
  nov: 11, november: 11, dec: 12, december: 12,
};
const MONTH_NAMES = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

const DATE_LABEL = /\b(?:date|dt|dated|bill\s*date|invoice\s*date|order\s*date|txn\s*date|date\s*&?\s*time)\b/i;
const NOT_A_BILL_DATE = /\b(?:due|expiry|expires?|exp|valid(?:ity)?|best\s*before|mfg|manufactur\w*|batch|use\s*by|check[\s-]*out)\b/i;

function validDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return toLocalDate(d);
}

const fullYear = (y: number) => (y < 100 ? 2000 + y : y);

function datesIn(line: string, dayFirst: boolean): string[] {
  const text = line.replace(/(?<=\d)[Oo](?=\d)|(?<=\d)[Oo](?=\b)|\b[Oo](?=\d)/g, "0");
  const out: string[] = [];
  const push = (d: string | null) => d && !out.includes(d) && out.push(d);

  for (const m of text.matchAll(/\b(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})\b/g)) {
    push(validDate(Number(m[1]), Number(m[2]), Number(m[3])));
  }
  for (const m of text.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = fullYear(Number(m[3]));
    // A part above 12 can only be the day; otherwise follow the user's convention.
    const dayIsFirst = a > 12 ? true : b > 12 ? false : dayFirst;
    push(dayIsFirst ? validDate(y, b, a) : validDate(y, a, b));
  }
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s/.,-]*(${MONTH_NAMES})[a-z]*[\\s/.,-]*(\\d{4}|\\d{2})\\b`, "gi"))) {
    push(validDate(fullYear(Number(m[3])), MONTHS[m[2].toLowerCase().slice(0, 3)], Number(m[1])));
  }
  for (const m of text.matchAll(new RegExp(`\\b(${MONTH_NAMES})[a-z]*[\\s.,-]*(\\d{1,2})(?:st|nd|rd|th)?[\\s,.-]+(\\d{4})\\b`, "gi"))) {
    push(validDate(Number(m[3]), MONTHS[m[1].toLowerCase().slice(0, 3)], Number(m[2])));
  }
  return out;
}

function findDates(lines: string[], now: Date, dayFirst: boolean): DateCandidate[] {
  const latest = new Date(now);
  latest.setDate(latest.getDate() + 1);
  const oldest = new Date(now);
  oldest.setFullYear(oldest.getFullYear() - 10);

  const out: DateCandidate[] = [];
  lines.forEach((line, i) => {
    for (const date of datesIn(line, dayFirst)) {
      const d = new Date(`${date}T12:00:00`);
      if (d > latest || d < oldest) continue;
      let score = Math.max(0, 14 - i); // bills print the date near the top
      if (DATE_LABEL.test(line)) score += 40;
      if (NOT_A_BILL_DATE.test(line)) score -= 60;
      if (/\d{1,2}:\d{2}/.test(line)) score += 6;
      const ageDays = (now.getTime() - d.getTime()) / 86_400_000;
      if (ageDays > 400) score -= 10; // old dates are more often OCR slips
      out.push({ date, line, score });
    }
  });
  const best = new Map<string, DateCandidate>();
  for (const c of out) {
    const existing = best.get(c.date);
    if (!existing || c.score > existing.score) best.set(c.date, c);
  }
  return [...best.values()].filter((c) => c.score > -20).sort((a, b) => b.score - a.score || (a.date < b.date ? 1 : -1));
}

/* ------------------------------- merchant ----------------------------- */

const MERCHANT_LABEL = /^(?:sold\s*by|merchant|store|restaurant|outlet|shop|paid\s*to|payee|billed\s*by|vendor|from)\s*[:-]\s*(.+)$/i;
const NOT_MERCHANT =
  /\b(?:tax|invoice|bill|receipt|cash\s*memo|gstin|gst|cin|fssai|phone|ph|tel|mob|mobile|www|http|email|e-?mail|address|date|time|cashier|table|order|customer|welcome|thank|original|duplicate|copy|token|pan|hsn|qty|rate|amount|item|description|total|visit|again|powered)\b|\.com\b|\.in\b/i;
const ADDRESS_LIKE = /\b(?:road|rd|street|st|nagar|colony|floor|near|opp|opposite|sector|block|plot|shop\s*no|no\.|lane|market|mall|city|dist|state|pin)\b|\b\d{6}\b/i;

function titleCase(name: string): string {
  const letters = name.replace(/[^A-Za-z]/g, "");
  if (letters.length < 3 || letters !== letters.toUpperCase()) return name; // already mixed case
  const words = name.split(" ");
  // A short single word is most likely a brand (KFC, IKEA); in longer names every word is title-cased.
  if (words.length === 1 && letters.length <= 4) return name;
  return words.map((w) => (w.replace(/[^A-Za-z]/g, "").length <= 1 ? w : w[0] + w.slice(1).toLowerCase())).join(" ");
}

function cleanMerchant(raw: string): string {
  return titleCase(raw.replace(/[^A-Za-z0-9&'.\- ]/g, " ").replace(/\s+/g, " ").replace(/^[\s.-]+|[\s.-]+$/g, ""));
}

function findMerchant(lines: string[]): string | undefined {
  for (const line of lines.slice(0, 14)) {
    const labelled = MERCHANT_LABEL.exec(line);
    if (labelled) {
      const name = cleanMerchant(labelled[1]);
      if (name.replace(/[^A-Za-z]/g, "").length >= 3) return name;
    }
  }
  for (const line of lines.slice(0, 8)) {
    const letters = line.replace(/[^A-Za-z]/g, "").length;
    if (letters < 3 || letters / line.replace(/\s/g, "").length < 0.6 || line.length > 40) continue;
    if (NOT_MERCHANT.test(line) || ADDRESS_LIKE.test(line)) continue;
    const name = cleanMerchant(line);
    if (name.replace(/[^A-Za-z]/g, "").length >= 3) return name;
  }
  return undefined;
}

/* -------------------------------- parse ------------------------------- */

const REFUND = /\b(?:credit\s*note|refund(?:ed)?|sales?\s*return|return\s*invoice)\b/i;
const HEADER_WORDS = /\b(?:tax\s+)?(?:invoice|bill|receipt|cash\s*memo)\b/gi;

/** Reads the amount, date and merchant candidates out of a bill's OCR text. */
export function parseBillText(text: string, options: BillOptions = {}): ParsedBill {
  const { now = new Date(), dayFirst = true } = options;
  const lines = toLines(text);
  const amounts = findAmounts(lines);
  const dates = findDates(lines, now, dayFirst);
  const merchant = findMerchant(lines);

  const top = amounts[0];
  const rival = amounts.find((a) => a !== top && a.keyword && a.score > (top?.score ?? 0) - 15 && a.value !== top?.value);
  const confidence: ParsedBill["confidence"] = !top
    ? "low"
    : top.keyword && !rival
      ? "high"
      : top.keyword
        ? "medium"
        : "low";

  return {
    amounts,
    dates,
    merchant,
    isRefund: REFUND.test(text),
    confidence,
    categoryHint: [merchant ?? "", ...lines.slice(0, 10)].join(" ").replace(HEADER_WORDS, " "),
  };
}

export interface BillDraftResult {
  bill: ParsedBill;
  /** Null when no amount could be read at all; the caller should ask for a better photo. */
  draft: TransactionDraft | null;
}

/** OCR text to a draft the user can check: best amount, best date, merchant, guessed category. */
export function billToDraft(text: string, options: BillOptions & DraftOptions = {}): BillDraftResult {
  const { now = new Date(), dayFirst, ...draftOptions } = options;
  const bill = parseBillText(text, { now, dayFirst });
  const amount = bill.amounts[0];
  if (!amount) return { bill, draft: null };
  const draft = draftFromFields(
    {
      type: bill.isRefund ? "income" : "expense",
      amount: amount.value,
      date: bill.dates[0]?.date ?? toLocalDate(now),
      counterParty: bill.merchant,
      hint: bill.categoryHint,
    },
    { now, ...draftOptions },
  );
  return { bill, draft };
}


/** Days from `a` to `b` (both YYYY-MM-DD), by calendar day. */
const dayGap = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * An expense already saved that looks like this bill: the same amount within a day, and the same
 * merchant when both are known. Shown as a warning (never blocks saving), since a bill is often scanned twice.
 */
export function findDuplicate(
  draft: Pick<TransactionDraft, "amount" | "date" | "counterParty" | "type">,
  rows: readonly CalcRow[],
): CalcRow | null {
  const party = plain(draft.counterParty ?? "");
  return (
    rows.find((r) => {
      if (r.type !== draft.type || Math.abs(r.amount - draft.amount) > 0.005 || dayGap(r.date, draft.date) > 1) return false;
      const other = plain(r.merchant ?? "");
      return !party || !other || other.includes(party) || party.includes(other);
    }) ?? null
  );
}
