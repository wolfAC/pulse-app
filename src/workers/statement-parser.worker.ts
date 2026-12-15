/**
 * statement-parser.worker.ts
 * components/finance/statement-parser.worker.ts
 *
 * Thin orchestrator — all bank-specific logic lives in /public/parsers/*.parser.js
 * Adding a new bank = drop a new parser file, no worker changes needed.
 *
 * Message in:  { file: File, providerId?: string }
 * Messages out:
 *   { type: "progress",  value: number }
 *   { type: "detected",  providerId: string }
 *   { type: "done",      rows: ParsedRow[] }
 *   { type: "error",     message: string }
 */

import "@/lib/polyfills/readable-stream-async-iterator"; // WebKit lacks it; PDF.js needs it
import { search } from "fast-fuzzy";

export interface ParsedRow {
  date: string;
  time: string;
  details: string;
  counterParty: string;
  type: "income" | "expense" | "self";
  amount: number;
  refId: string;
  bank: string;
  category?: string;
  /** The running balance after this row, when the statement prints one */
  balance?: number;
  /** Which way the money went, before a transfer between the user's own accounts is set aside as "self" */
  flow?: "debit" | "credit";
}

/** The statement's own counts and totals, when it prints them (the last page of an SBI statement does). */
export interface StatementSummary {
  drCount: number;
  crCount: number;
  totalDebits: number;
  totalCredits: number;
  closingBalance: number | null;
  broughtForward: number | null;
}

/** Whether what was read matches what the statement says it contains. */
export interface StatementCheck {
  ok: boolean;
  message: string;
}

/** The balance after the newest row, to offer as the forecast's starting point. */
export interface StatementClosing {
  amount: number;
  /** The row's date as the parser writes it, e.g. "09 Dec, 2026" */
  date: string;
}

interface ParserModule {
  detect: (lines: string[]) => boolean;
  parse: (lines: string[]) => ParsedRow[];
  summarize?: (lines: string[]) => StatementSummary | null;
}

type WorkerMsg =
  | { type: "progress"; value: number }
  | { type: "detected"; providerId: string }
  | { type: "password"; incorrect: boolean }
  | { type: "done"; rows: ParsedRow[]; check?: StatementCheck; closing?: StatementClosing }
  | { type: "error"; message: string };

function post(msg: WorkerMsg) {
  self.postMessage(msg);
}

// ─── Provider registry ────────────────────────────────────────────────────────
// Plain string[] — add a new ID and drop a parser file in /public/parsers/

const PROVIDER_IDS: string[] = ["gpay", "canara", "sbi"];
type ProviderId = string;

// ─── Entity resolution ────────────────────────────────────────────────────────

const BANK_PREFIXES: RegExp[] = [
  /^UPI[/\-\s]+/i,
  /^POS\s*/i,
  /^NEFT[/\-\s]*/i,
  /^IMPS[/\-\s]*/i,
  /^ACH\s+[CD]\s*/i,
  /^NACH\s+DR\s*/i,
  /^ATM[/\-\s]*/i,
  /^RTGS[/\-\s]*/i,
  /^INB\s+/i,
  /^MB\s+/i,
];

const MERCHANT_LOOKUP: string[] = [
  "Amazon", "Flipkart", "Zomato", "Swiggy", "Razorpay", "PhonePe",
  "Google Pay", "Paytm", "Netflix", "Spotify", "YouTube", "Hotstar",
  "Uber", "Ola", "Rapido", "BigBasket", "Blinkit", "Zepto",
  "Myntra", "Nykaa", "Ajio", "IRCTC", "MakeMyTrip", "Goibibo",
  "BookMyShow", "Jio", "Airtel", "Vi", "BSNL", "LIC",
  "Bajaj Allianz", "Star Health", "Zerodha", "Groww",
  "HDFC Bank", "ICICI Bank", "SBI", "Axis Bank", "Kotak",
];

function normalizeCounterParty(raw: string): string {
  let s = raw.trim();
  for (const pattern of BANK_PREFIXES) s = s.replace(pattern, "");
  // strip trailing numeric reference IDs (e.g. /REF123456789)
  s = s.replace(/\s*\/?\d{9,}$/g, "").trim();
  s = s.replace(/[/\\|]+/g, " ").trim();
  s = s.replace(/\s+(INDIA|PRIVATE LIMITED|PVT\.?\s*LTD|LTD|INC|CORP)\.?\s*$/i, "").trim();
  if (!s) return raw.trim();
  const matches = search(s, MERCHANT_LOOKUP, { threshold: 0.7 });
  return matches[0] ?? toTitleCase(s);
}

function toTitleCase(s: string): string {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

// ─── Local categorization matrix ─────────────────────────────────────────────

const CATEGORIZATION_MATRIX: Record<string, string[]> = {
  "Food & Dining":  ["zomato", "swiggy", "dominos", "pizza", "kfc", "mcdonald", "burger", "restaurant", "cafe", "biryani"],
  "Shopping":       ["amazon", "flipkart", "myntra", "meesho", "ajio", "nykaa"],
  "Transport":      ["uber", "ola", "rapido", "petrol", "fuel", "metro", "irctc", "railway", "cab", "fastag"],
  "Entertainment":  ["netflix", "spotify", "youtube", "bookmyshow", "prime", "hotstar", "disney"],
  "Utilities":      ["jio", "airtel", "bsnl", "electricity", "water", "gas", "broadband", "recharge"],
  "Health":         ["pharmacy", "medical", "hospital", "clinic", "doctor", "chemist", "apollo", "medplus", "1mg"],
  "Finance":        ["lic", "insurance", "sip", "mutual fund", "zerodha", "groww", "loan", "emi", "bajaj"],
  "Groceries":      ["bigbasket", "blinkit", "zepto", "dunzo", "supermarket", "mart", "grofers"],
  "Transfer":       ["transfer", "phonepe", "gpay", "paytm", "neft", "imps", "upi"],
};

function predictCategory(counterParty: string, details: string): string {
  const text = `${counterParty} ${details}`.toLowerCase();
  let bestCat = "Other";
  let bestScore = 0;
  for (const [cat, keywords] of Object.entries(CATEGORIZATION_MATRIX)) {
    const score = keywords.filter((kw) => text.includes(kw)).length;
    if (score > bestScore) { bestScore = score; bestCat = cat; }
  }
  return bestCat;
}

async function loadParser(id: ProviderId): Promise<ParserModule> {
  // Fetch the parser source and re-import via a Blob URL.
  // This sidesteps worker dynamic-import restrictions on absolute URLs
  // that affect Chrome/Firefox when running from localhost or behind Turbopack.
  const url = `${self.location.origin}/parsers/${id}.parser.js`;
  const res = await fetch(url);
  if (!res.ok)
    throw new Error(`Failed to fetch parser: ${url} (${res.status})`);
  const src = await res.text();
  const blob = new Blob([src], { type: "text/javascript" });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const mod = (await import(
      /* webpackIgnore: true */ blobUrl
    )) as ParserModule;
    if (typeof mod.parse !== "function" || typeof mod.detect !== "function") {
      throw new Error(`Parser "${id}" is missing parse() or detect() export`);
    }
    return mod;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

// ─── PDF text extractor ───────────────────────────────────────────────────────

async function extractLines(file: File, password?: string): Promise<string[]> {
  // The "legacy" build carries the small polyfills newer pdf.js needs (for example Uint8Array.toHex), so
  // statements also open in older browsers and WebViews. The standard build fails there with "toHex is not a function".
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), password }).promise;

  const allItems: { str: string; x: number; y: number; page: number }[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    post({ type: "progress", value: Math.round(10 + (p / pdf.numPages) * 45) });
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    for (const raw of content.items as { str: string; transform: number[] }[]) {
      const str = raw.str.trim();
      if (!str) continue;
      allItems.push({
        str,
        x: Math.round(raw.transform[4]),
        y: Math.round(raw.transform[5]),
        page: p,
      });
    }
  }

  // Bucket items into visual lines (±4 px y tolerance)
  const lineMap = new Map<string, { x: number; str: string }[]>();
  for (const item of allItems) {
    const key = `${item.page}__${Math.round(item.y / 4) * 4}`;
    if (!lineMap.has(key)) lineMap.set(key, []);
    lineMap.get(key)!.push({ x: item.x, str: item.str });
  }

  return Array.from(lineMap.keys())
    .sort((a, b) => {
      const [pa, ya] = a.split("__").map(Number);
      const [pb, yb] = b.split("__").map(Number);
      return pa !== pb ? pa - pb : yb - ya;
    })
    .map((k) =>
      lineMap
        .get(k)!
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(" ")
        .trim(),
    )
    .filter(Boolean);
}

// ─── Message handler ──────────────────────────────────────────────────────────

/** pdf.js rejects a locked file with a PasswordException: code 1 = needs a password, 2 = the one given is wrong. */
function passwordProblem(err: unknown): { incorrect: boolean } | null {
  const e = err as { name?: string; code?: number } | null;
  if (e && e.name === "PasswordException") return { incorrect: e.code === 2 };
  return null;
}

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** Compares what was read with the statement's own summary, so a missed or doubled row is seen before saving. */
function checkAgainst(rows: ParsedRow[], summary: StatementSummary): StatementCheck | undefined {
  if (!rows.every((r) => r.flow)) return undefined;
  const debits = rows.filter((r) => r.flow === "debit");
  const credits = rows.filter((r) => r.flow === "credit");
  const sum = (list: ParsedRow[]) => Math.round(list.reduce((t, r) => t + r.amount, 0) * 100) / 100;
  const ok =
    debits.length === summary.drCount &&
    credits.length === summary.crCount &&
    Math.abs(sum(debits) - summary.totalDebits) < 0.01 &&
    Math.abs(sum(credits) - summary.totalCredits) < 0.01;
  return ok
    ? { ok, message: `Matches the statement's own summary: ${summary.drCount} debits (${inr(summary.totalDebits)}) and ${summary.crCount} credits (${inr(summary.totalCredits)}).` }
    : {
        ok,
        message: `Read ${debits.length} debits (${inr(sum(debits))}) and ${credits.length} credits (${inr(sum(credits))}), but the statement says ${summary.drCount} debits (${inr(summary.totalDebits)}) and ${summary.crCount} credits (${inr(summary.totalCredits)}). Some rows may be missing or doubled, so check the preview before importing.`,
      };
}

self.onmessage = async (
  e: MessageEvent<{ file: File; providerId?: string; password?: string }>,
) => {
  const { file, providerId, password } = e.data;

  try {
    post({ type: "progress", value: 5 });

    // 1. Extract text from PDF (a locked file asks for its password)
    let lines: string[];
    try {
      lines = await extractLines(file, password);
    } catch (err) {
      const locked = passwordProblem(err);
      if (locked) {
        post({ type: "password", incorrect: locked.incorrect });
        return;
      }
      throw err;
    }
    post({ type: "progress", value: 60 });

    // 2. Resolve provider — manual pick or auto-detect
    let resolvedId: ProviderId | undefined;

    if (providerId && PROVIDER_IDS.includes(providerId)) {
      resolvedId = providerId;
    } else {
      for (const id of PROVIDER_IDS) {
        const mod = await loadParser(id);
        if (mod.detect(lines)) {
          resolvedId = id;
          break;
        }
      }
    }

    if (!resolvedId) {
      post({
        type: "error",
        message:
          "Could not detect statement format. Please select a provider manually.",
      });
      return;
    }

    post({ type: "detected", providerId: resolvedId });
    post({ type: "progress", value: 70 });

    // 3. Load the correct parser and run it
    const parser = await loadParser(resolvedId);
    const rawRows = parser.parse(lines);
    const rows: ParsedRow[] = rawRows.map((row) => {
      const counterParty = normalizeCounterParty(row.counterParty);
      return { ...row, counterParty, category: predictCategory(counterParty, row.details) };
    });
    post({ type: "progress", value: 95 });

    if (rows.length === 0) {
      post({
        type: "error",
        message:
          "No transactions found. Make sure this is a valid statement PDF.",
      });
      return;
    }

    // 4. Check against the statement's own summary, and note the balance after the newest row
    const summary = parser.summarize?.(lines) ?? null;
    const check = summary ? checkAgainst(rows, summary) : undefined;
    const last = rows[rows.length - 1];
    const closing: StatementClosing | undefined =
      summary?.closingBalance != null || last.balance != null
        ? { amount: summary?.closingBalance ?? (last.balance as number), date: last.date }
        : undefined;

    post({ type: "progress", value: 100 });
    post({ type: "done", rows, check, closing });
  } catch (err) {
    post({ type: "error", message: String(err) });
  }
};
