// Pure reminder maths for events. No DB or React imports: the dialog, the reminder worker and the native
// scheduler all share it, so a reminder reads and fires the same everywhere.

import type { EventReminder } from "../types";

/** Time of day used when an event has a date but no start time. */
export const DEFAULT_START_TIME = "09:00";

/** A reminder is dropped once its event started longer ago than this. */
export const REMINDER_GRACE_MS = 60 * 60 * 1000;

export const REMINDER_PRESETS: { value: number; label: string }[] = [
  { value: 0, label: "At time of event" },
  { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
  { value: 1440, label: "1 day before" },
  { value: 2880, label: "2 days before" },
  { value: 10080, label: "1 week before" },
];

interface ReminderSource {
  id: string;
  title: string;
  startDate: string;
  startTime?: string;
  reminders?: EventReminder[];
}

export interface ReminderFire {
  at: number;
  offsetMin: number;
  note?: string;
}

/** The event's start as epoch ms in local time (`startDate` may be "YYYY-MM-DD" or a full ISO string). */
export function eventStartMs(event: Pick<ReminderSource, "startDate" | "startTime">): number {
  const [y, m, d] = event.startDate.split("T")[0].split("-").map(Number);
  const [hh, mm] = (event.startTime || DEFAULT_START_TIME).split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export function reminderLabel(offsetMin: number): string {
  const preset = REMINDER_PRESETS.find((p) => p.value === offsetMin);
  if (preset) return preset.label;
  if (offsetMin % 1440 === 0) return `${offsetMin / 1440} days before`;
  if (offsetMin % 60 === 0) return `${offsetMin / 60} hours before`;
  return `${offsetMin} minutes before`;
}

function leadText(offsetMin: number): string {
  if (offsetMin === 0) return "now";
  if (offsetMin % 1440 === 0) {
    const d = offsetMin / 1440;
    return `in ${d} ${d === 1 ? "day" : "days"}`;
  }
  if (offsetMin % 60 === 0) {
    const h = offsetMin / 60;
    return `in ${h} ${h === 1 ? "hour" : "hours"}`;
  }
  return `in ${offsetMin} minutes`;
}

/** `"Launch" starts in 1 hour`, with the reminder's own note on a second line when it has one. */
export function reminderMessage(title: string, reminder: Pick<EventReminder, "offsetMin" | "note">): string {
  const base = `"${title}" starts ${leadText(reminder.offsetMin)}`;
  const note = reminder.note?.trim();
  return note ? `${base}\n${note}` : base;
}

/** Reminders that haven't fired yet, earliest first. */
export function reminderFireTimes(event: ReminderSource, now: number = Date.now()): ReminderFire[] {
  const start = eventStartMs(event);
  return (event.reminders ?? [])
    .map((r) => ({ at: start - r.offsetMin * 60_000, offsetMin: r.offsetMin, note: r.note }))
    .filter((f) => f.at > now)
    .sort((a, b) => a.at - b.at);
}

/** Reminders whose time has come and whose event hasn't been over for longer than the grace. */
export function dueReminders(event: ReminderSource, now: number = Date.now()): ReminderFire[] {
  const start = eventStartMs(event);
  if (now > start + REMINDER_GRACE_MS) return [];
  return (event.reminders ?? [])
    .map((r) => ({ at: start - r.offsetMin * 60_000, offsetMin: r.offsetMin, note: r.note }))
    .filter((f) => f.at <= now);
}
