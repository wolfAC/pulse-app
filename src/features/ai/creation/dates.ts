/** Reads a due date from words. Pure; every result is a local YYYY-MM-DD or null. */

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_RE = `(${MONTHS.map((m) => m.slice(0, 3)).join("|")})[a-z]*\\.?`;

const pad = (n: number) => String(n).padStart(2, "0");
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** A valid calendar day, or null (rejects 2026-02-31). */
function make(y: number, m: number, d: number): Date | null {
  const date = new Date(y, m, d);
  return date.getFullYear() === y && date.getMonth() === m && date.getDate() === d ? date : null;
}

const monthIndex = (word: string) => MONTHS.findIndex((m) => m.startsWith(word.slice(0, 3).toLowerCase()));

/** With no year given, the next time that day comes round (today counts). */
function nextOccurrence(month: number, day: number, today: Date): Date | null {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const thisYear = make(today.getFullYear(), month, day);
  if (thisYear && thisYear >= start) return thisYear;
  return make(today.getFullYear() + 1, month, day);
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function addMonths(d: Date, n: number): Date {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
}

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };

/**
 * The first date found in `text`: "2027-01-15", "30 June", "June 30", "June 30, 2027", "tomorrow",
 * "next week", "next month", "end of the year", "in 3 months". Returns null when there isn't one.
 */
export function parseDate(text: string, today: Date): string | null {
  const t = text.toLowerCase();

  const iso = t.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    const d = make(+iso[1], +iso[2] - 1, +iso[3]);
    return d ? isoOf(d) : null;
  }

  const dayFirst = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}(?:,?\\s+(\\d{4}))?`));
  const monthFirst = t.match(new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`));
  const named = dayFirst
    ? { month: monthIndex(dayFirst[2]), day: +dayFirst[1], year: dayFirst[3] ? +dayFirst[3] : null }
    : monthFirst
      ? { month: monthIndex(monthFirst[1]), day: +monthFirst[2], year: monthFirst[3] ? +monthFirst[3] : null }
      : null;
  if (named && named.month >= 0) {
    const d = named.year ? make(named.year, named.month, named.day) : nextOccurrence(named.month, named.day, today);
    if (d) return isoOf(d);
  }

  // "by June", "in march": the last day of that month.
  const monthOnly = t.match(new RegExp(`\\b(?:by|before|until|in|end of)\\s+(?:the\\s+)?(?:end\\s+of\\s+)?${MONTH_RE}(?:\\s+(\\d{4}))?\\b`));
  if (monthOnly) {
    const month = monthIndex(monthOnly[1]);
    if (month >= 0) {
      let year = monthOnly[2] ? +monthOnly[2] : today.getFullYear();
      if (!monthOnly[2] && new Date(year, month + 1, 0) < new Date(today.getFullYear(), today.getMonth(), today.getDate())) year += 1;
      return isoOf(new Date(year, month + 1, 0));
    }
  }

  if (/\btoday\b/.test(t)) return isoOf(today);
  if (/\byesterday\b/.test(t)) return isoOf(addDays(today, -1));
  if (/\btomorrow\b/.test(t)) return isoOf(addDays(today, 1));
  if (/\bnext week\b/.test(t)) return isoOf(addDays(today, 7));
  if (/\bnext month\b/.test(t)) return isoOf(addMonths(today, 1));
  if (/\bnext year\b/.test(t)) return isoOf(addMonths(today, 12));
  if (/\bend of (?:the |this )?year\b|\bby (?:the )?year[- ]?end\b/.test(t)) return isoOf(new Date(today.getFullYear(), 11, 31));
  if (/\bend of (?:the |this )?month\b/.test(t)) return isoOf(new Date(today.getFullYear(), today.getMonth() + 1, 0));
  if (/\bend of (?:the |this )?week\b/.test(t)) return isoOf(addDays(today, (7 - today.getDay()) % 7));

  const rel = t.match(/\bin\s+(\d{1,3}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(day|week|month|year)s?\b/);
  if (rel) {
    const n = /^\d/.test(rel[1]) ? +rel[1] : NUMBER_WORDS[rel[1]];
    if (rel[2] === "day") return isoOf(addDays(today, n));
    if (rel[2] === "week") return isoOf(addDays(today, n * 7));
    if (rel[2] === "month") return isoOf(addMonths(today, n));
    return isoOf(addMonths(today, n * 12));
  }
  return null;
}

/** True when the text contains words that point at a date, so a model-supplied date can be believed. */
export const mentionsDate = (text: string): boolean =>
  /\d|\b(today|tomorrow|yesterday|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(text);

export const isIsoDate = (value: string): boolean => {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return !!m && make(+m[1], +m[2] - 1, +m[3]) !== null;
};

/** Spreads `count` checkpoints evenly between `from` and `to`, the last one on `to`. */
export function checkpoints(from: Date, to: string, count: number): string[] {
  const end = new Date(`${to}T00:00:00`);
  const span = end.getTime() - new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  if (!(span > 0)) return [];
  return Array.from({ length: count }, (_, i) =>
    isoOf(new Date(new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime() + (span * (i + 1)) / count)),
  );
}

export const formatShort = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
