import { HealthEntry } from "@/db/types";
import type { MedicineLog } from "@/features/health/types";
import { formatDate } from "@/utils/formatters";

export function getDateLogMap(logs: MedicineLog[], selectedDate: string) {
  const map = new Map<string, boolean>();
  for (const log of logs) {
    if (log.scheduledDate === selectedDate) map.set(log.medicineId, true);
  }
  return map;
}

export function toDateKey(ts: string | number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function toDateStr(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatDateLabel(dateStr: string) {
  const today = toDateStr(new Date());
  const yesterday = toDateStr(new Date(+new Date() - 86400000));
  if (dateStr === today) return "Today";
  if (dateStr === yesterday) return "Yesterday";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${weekdays[date.getDay()]}, ${dd}-${mm}-${date.getFullYear()}`;
}

export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function formatValue(entry: HealthEntry) {
  return entry.type === "steps" || entry.type === "calories"
    ? entry.value.toLocaleString()
    : entry.value;
}

/** Last 7 calendar days (oldest first, today last) of one metric: the day's latest entry, or null. */
export function getMetricHistory(entries: HealthEntry[], type: string) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const values = days.map((day) => {
    const key = toDateKey(day.getTime());
    const latest = entries
      .filter((e) => e.type === type && toDateKey(e.createdAt) === key)
      .sort((a, b) => b.createdAt - a.createdAt)[0];
    return latest ? latest.value : null;
  });
  const labels = days.map((day) => day.toLocaleDateString("en-US", { weekday: "short" }));
  return { values, labels };
}

/** The day in words: today, yesterday, or the date. */
export function formatDay(ts: number) {
  const label = formatDateLabel(toDateStr(new Date(ts)));
  return label === "Today" || label === "Yesterday" ? label : formatDate(ts, { includeWeekday: true });
}

export const monthKey = (ts: number) => toDateStr(new Date(ts)).slice(0, 7);

/** Monday 00:00 of the week a moment falls in. */
export function weekStart(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export const workoutTime = (minutes: number) => (minutes < 60 ? `${minutes} min` : formatDuration(minutes));

/** How much the weight moved over the last 30 days, in words. */
export function weightChange(entries: HealthEntry[]) {
  const month = entries
    .filter((e) => e.type === "weight" && Date.now() - e.createdAt < 30 * 86400000)
    .sort((a, b) => a.createdAt - b.createdAt);
  if (month.length < 2) return undefined;
  const diff = Math.round((month[month.length - 1].value - month[0].value) * 10) / 10;
  return diff === 0 ? "No change this month" : `${Math.abs(diff)} ${diff < 0 ? "less" : "more"} this month`;
}
