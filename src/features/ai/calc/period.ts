import type { Period } from "./spec";

/** A span of whole local days, both ends included, as YYYY-MM-DD (sorts as text). */
export interface DayRange {
  from: string;
  to: string;
  label: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = MONTHS.map((m) => m.slice(0, 3));

/**
 * The day a transaction belongs to. A date written at the front of the text wins ("2026-03-04T00:00:00Z"
 * is the 4th, the same reading the analytics use for months), so a phone in another time zone does not
 * move a transaction to the neighbouring day. Anything else is read as a moment in local time.
 */
export function dayOf(iso: string): string | null {
  const written = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (written) return `${written[1]}-${written[2]}-${written[3]}`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : key(d);
}

const parseKey = (k: string): Date => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monthName = (year: number, month0: number) => `${MONTHS[month0]} ${year}`;

export const daysBetween = (from: string, to: string): number =>
  Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000) + 1;

/** Longest span a custom range may cover, so a typo cannot ask for centuries. */
const MAX_DAYS = 3660;

/** Turns the model's period into real days, using `today` (local) for the relative words. Weeks start on Monday. */
export function resolvePeriod(period: Period, today: Date): DayRange | null {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const y = t.getFullYear();
  const m = t.getMonth();

  if (typeof period === "string") {
    switch (period) {
      case "today":
        return { from: key(t), to: key(t), label: "today" };
      case "yesterday": {
        const d = addDays(t, -1);
        return { from: key(d), to: key(d), label: "yesterday" };
      }
      case "this_week": {
        const monday = addDays(t, -((t.getDay() + 6) % 7));
        return { from: key(monday), to: key(t), label: "this week" };
      }
      case "last_week": {
        const monday = addDays(t, -((t.getDay() + 6) % 7) - 7);
        return { from: key(monday), to: key(addDays(monday, 6)), label: "last week" };
      }
      case "last_7_days":
        return { from: key(addDays(t, -6)), to: key(t), label: "the last 7 days" };
      case "last_30_days":
        return { from: key(addDays(t, -29)), to: key(t), label: "the last 30 days" };
      case "this_month":
        return { from: key(new Date(y, m, 1)), to: key(t), label: `${monthName(y, m)} so far` };
      case "last_month": {
        const first = new Date(y, m - 1, 1);
        return { from: key(first), to: key(new Date(y, m, 0)), label: monthName(first.getFullYear(), first.getMonth()) };
      }
      case "this_year":
        return { from: `${y}-01-01`, to: key(t), label: `${y} so far` };
      case "last_year":
        return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, label: String(y - 1) };
    }
  }

  if ("month" in period) {
    const [py, pm] = period.month.split("-").map(Number);
    return { from: key(new Date(py, pm - 1, 1)), to: key(new Date(py, pm, 0)), label: monthName(py, pm - 1) };
  }

  const from = parseKey(period.from);
  const to = parseKey(period.to);
  // Reject dates that roll over (2026-02-31) and ranges that run backwards or are huge.
  if (key(from) !== period.from || key(to) !== period.to) return null;
  const days = daysBetween(period.from, period.to);
  if (days < 1 || days > MAX_DAYS) return null;
  const sameYear = from.getFullYear() === to.getFullYear();
  const label = `${from.getDate()} ${SHORT[from.getMonth()]}${sameYear ? "" : ` ${from.getFullYear()}`} to ${to.getDate()} ${SHORT[to.getMonth()]} ${to.getFullYear()}`;
  return { from: period.from, to: period.to, label };
}

/**
 * How many days, weeks or months a range covers. Months are counted as fractions of the
 * calendar months the range touches, so "this month so far" is not treated as a whole month.
 */
export function unitsIn(range: DayRange, per: "day" | "week" | "month"): number {
  const days = daysBetween(range.from, range.to);
  if (per === "day") return days;
  if (per === "week") return days / 7;
  let total = 0;
  const end = parseKey(range.to);
  for (let d = parseKey(range.from); d <= end; ) {
    const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const stop = monthEnd < end ? monthEnd : end;
    total += (Math.round((stop.getTime() - d.getTime()) / 86_400_000) + 1) / monthEnd.getDate();
    d = addDays(stop, 1);
  }
  return total;
}
