// Rewrites a written reply into words that sound right when spoken: money, numbers, dates, units
// and list lines. Plain code, no model. Used by every voice engine.

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function below1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(n % 10 ? `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}` : TENS[Math.floor(n / 10)]);
  } else if (n > 0 || parts.length === 0) {
    parts.push(ONES[n]);
  }
  return parts.join(" ");
}

/** 1234567 -> "twelve lakh thirty four thousand five hundred sixty seven" is Indian; this uses the western scale. */
export function numberToWords(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (value < 0) return `minus ${numberToWords(-value)}`;
  let n = Math.floor(value);
  if (n >= 1e15) return String(n);
  if (n === 0) return "zero";
  const scales: [number, string][] = [
    [1e12, "trillion"],
    [1e9, "billion"],
    [1e6, "million"],
    [1e3, "thousand"],
  ];
  const parts: string[] = [];
  for (const [size, name] of scales) {
    if (n >= size) {
      parts.push(`${below1000(Math.floor(n / size))} ${name}`);
      n %= size;
    }
  }
  if (n > 0) parts.push(below1000(n));
  return parts.join(" ");
}

const spokenNumber = (raw: string): string => {
  const clean = raw.replace(/,/g, "");
  const [whole, frac] = clean.split(".");
  const words = numberToWords(Number(whole));
  if (!frac) return words;
  return `${words} point ${[...frac].map((d) => ONES[Number(d)]).join(" ")}`;
};

const MONTHS: Record<string, string> = {
  jan: "January", feb: "February", mar: "March", apr: "April", may: "May", jun: "June",
  jul: "July", aug: "August", sep: "September", sept: "September", oct: "October", nov: "November", dec: "December",
};

const ORDINAL_ONES = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth"];
function ordinal(n: number): string {
  if (n < 20) return ORDINAL_ONES[n];
  if (n % 10 === 0) return `${TENS[n / 10].replace(/y$/, "ie")}th`;
  return `${TENS[Math.floor(n / 10)]} ${ORDINAL_ONES[n % 10]}`;
}

const UNITS: [RegExp, string, string][] = [
  [/\bkm\b/g, "kilometer", "kilometers"],
  [/\bkg\b/g, "kilogram", "kilograms"],
  [/\bmg\b/g, "milligram", "milligrams"],
  [/\bml\b/g, "milliliter", "milliliters"],
  [/\bmin\b/g, "minute", "minutes"],
  [/\bhrs?\b/g, "hour", "hours"],
  [/\bbpm\b/g, "beats per minute", "beats per minute"],
];

/** Money, percents, dates, units and symbols as spoken words. */
export function toSpokenText(input: string): string {
  let t = input;
  // Money: ₹1,200 / Rs. 1,200.50 / INR 1200 / 1200 INR / $5
  const money = (amount: string, major: string, minor: string) => {
    const [whole, frac] = amount.replace(/,/g, "").split(".");
    const w = Number(whole);
    const base = `${numberToWords(w)} ${w === 1 ? major : `${major}s`}`;
    const cents = frac ? Number(frac.padEnd(2, "0").slice(0, 2)) : 0;
    return cents ? `${base} and ${numberToWords(cents)} ${minor}` : base;
  };
  t = t.replace(/(?:₹|\bRs\.?|\bINR)\s?(\d[\d,]*(?:\.\d+)?)/gi, (_, a: string) => money(a, "rupee", "paise"));
  t = t.replace(/(\d[\d,]*(?:\.\d+)?)\s?(?:INR|rupees?)\b/gi, (_, a: string) => money(a, "rupee", "paise"));
  t = t.replace(/\$\s?(\d[\d,]*(?:\.\d+)?)/g, (_, a: string) => money(a, "dollar", "cents"));
  t = t.replace(/€\s?(\d[\d,]*(?:\.\d+)?)/g, (_, a: string) => money(a, "euro", "cents"));

  // Dates: "12 Jan", "12 January 2026", "Jan 12"
  const monthRe = "(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?";
  t = t.replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${monthRe}(?:,?\\s+(\\d{4}))?`, "gi"), (m, d: string, mo: string, y?: string) => {
    const day = Number(d);
    if (day < 1 || day > 31) return m;
    return `${MONTHS[mo.toLowerCase()]} ${ordinal(day)}${y ? `, ${spokenYear(Number(y))}` : ""}`;
  });
  t = t.replace(new RegExp(`\\b${monthRe}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\d)(?:,?\\s+(\\d{4}))?`, "gi"), (m, mo: string, d: string, y?: string) => {
    const day = Number(d);
    if (day < 1 || day > 31) return m;
    return `${MONTHS[mo.toLowerCase()]} ${ordinal(day)}${y ? `, ${spokenYear(Number(y))}` : ""}`;
  });

  // Percent and units
  t = t.replace(/(\d[\d,]*(?:\.\d+)?)\s?%/g, (_, n: string) => `${spokenNumber(n)} percent`);
  for (const [re, one, many] of UNITS) {
    t = t.replace(new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s?${re.source}`, "gi"), (_, n: string) => `${n} ${Number(n.replace(/,/g, "")) === 1 ? one : many}`);
  }

  // Remaining numbers (not years like 2026, not inside words)
  t = t.replace(/(?<![\w.])\d[\d,]*(?:\.\d+)?(?![\w])/g, (n) => {
    const plain = n.replace(/,/g, "");
    if (/^(19|20)\d{2}$/.test(plain) && !n.includes(",")) return spokenYear(Number(plain));
    return spokenNumber(n);
  });

  // Symbols and shorthand
  t = t
    .replace(/&/g, " and ")
    .replace(/\be\.g\.,?/gi, "for example,")
    .replace(/\bi\.e\.,?/gi, "that is,")
    .replace(/\bvs\.?\b/gi, "versus")
    .replace(/\betc\.?/gi, "and so on")
    .replace(/\s[–—-]\s/g, ", ")
    .replace(/\s*\(([^)]*)\)/g, ", $1,")
    .replace(/\//g, " per ");
  return t.replace(/\s+/g, " ").replace(/\s+([,.;!?])/g, "$1").replace(/,\s*([.!?])/g, "$1").replace(/,{2,}/g, ",").replace(/,$/, "").trim();
}

function spokenYear(y: number): string {
  if (y >= 2000 && y < 2010) return numberToWords(y);
  const hi = Math.floor(y / 100);
  const lo = y % 100;
  return lo === 0 ? `${numberToWords(hi)} hundred` : `${numberToWords(hi)} ${lo < 10 ? `oh ${ONES[lo]}` : numberToWords(lo)}`;
}

/** List lines become their own sentences so the voice pauses between them. */
export function listLinesToSentences(text: string): string {
  const lines = text.split(/\n+/).filter((l) => l.trim());
  if (lines.length <= 1) return text.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "");
  return lines
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean)
    .map((line) => (/[.!?:]$/.test(line) ? line : `${line}.`))
    .join(" ");
}

/** Splits spoken text into sentences, keeping each one short enough to start playing quickly. */
export function splitSentences(text: string, maxLen = 220): string[] {
  const raw = text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) ?? [text];
  const out: string[] = [];
  for (const s of raw.map((x) => x.trim()).filter(Boolean)) {
    if (s.length <= maxLen) {
      out.push(s);
      continue;
    }
    let rest = s;
    while (rest.length > maxLen) {
      const cut = Math.max(rest.lastIndexOf(", ", maxLen), rest.lastIndexOf(" ", maxLen));
      const at = cut > 40 ? cut : maxLen;
      out.push(rest.slice(0, at + 1).trim());
      rest = rest.slice(at + 1).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}
