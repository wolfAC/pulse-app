// Dates for recurring payments. Pure functions on local calendar days written YYYY-MM-DD, so there is
// no timezone drift. No imports from the app (Cypress loads this file directly).

export type Frequency = "daily" | "weekly" | "biweekly" | "monthly" | "yearly";

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  daily: "Every day",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
  yearly: "Every year",
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Today as a local calendar day. */
export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function parts(day: string): { y: number; m: number; d: number } {
  const [y, m, d] = day.split("-").map(Number);
  return { y, m, d };
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-12; day 0 of the next month
}

function fromUtc(ms: number): string {
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** The day of the month a payment belongs on, taken from its first due date. */
export function anchorDayOf(day: string): number {
  return parts(day).d;
}

/**
 * The due date after `day`. Monthly and yearly payments keep their anchor day, so one due on the
 * 31st falls on the 28th/29th in February and goes back to the 31st afterwards.
 */
export function advanceDue(day: string, frequency: Frequency, anchorDay?: number): string {
  const { y, m, d } = parts(day);
  switch (frequency) {
    case "daily":
      return fromUtc(Date.UTC(y, m - 1, d + 1));
    case "weekly":
      return fromUtc(Date.UTC(y, m - 1, d + 7));
    case "biweekly":
      return fromUtc(Date.UTC(y, m - 1, d + 14));
    case "monthly": {
      const ny = m === 12 ? y + 1 : y;
      const nm = m === 12 ? 1 : m + 1;
      return `${ny}-${pad(nm)}-${pad(Math.min(anchorDay ?? d, daysInMonth(ny, nm)))}`;
    }
    case "yearly": {
      const ny = y + 1;
      return `${ny}-${pad(m)}-${pad(Math.min(anchorDay ?? d, daysInMonth(ny, m)))}`;
    }
  }
}

/** Whole days from `today` to `day` (negative when it is already past). */
export function daysUntil(day: string, today: string): number {
  const a = parts(day);
  const b = parts(today);
  return Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d)) / 86_400_000);
}

export interface DueShape {
  isActive: boolean;
  deleted?: boolean;
  nextDueDate: string;
  endDate?: string;
}

/** Items whose next due date has come (today or earlier), earliest first. */
export function dueItems<T extends DueShape>(items: T[], today: string): T[] {
  return items
    .filter((i) => i.isActive && !i.deleted && i.nextDueDate <= today && (!i.endDate || i.nextDueDate <= i.endDate))
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}

/** How many due dates have passed without being posted or skipped (1 = just due). Capped at 120. */
export function missedCount(
  item: { nextDueDate: string; frequency: Frequency; anchorDay?: number; endDate?: string },
  today: string,
): number {
  let count = 0;
  let due = item.nextDueDate;
  while (due <= today && (!item.endDate || due <= item.endDate) && count < 120) {
    count++;
    due = advanceDue(due, item.frequency, item.anchorDay);
  }
  return count;
}

/** "Due today", "Due in 3 days", "2 days overdue". */
export function dueLabel(day: string, today: string): string {
  const n = daysUntil(day, today);
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  if (n > 1) return `Due in ${n} days`;
  return `${-n} ${-n === 1 ? "day" : "days"} overdue`;
}

export function recurringKeyOf(title: string, amount: number, frequency: Frequency): string {
  return `${title.toLowerCase().replace(/\s+/g, " ").trim()}|${amount}|${frequency}`;
}
