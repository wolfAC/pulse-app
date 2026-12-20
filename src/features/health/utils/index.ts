import { HealthEntry } from "@/db/types";
import type { MedicineLog } from "@/features/health/types";
import { formatDate } from "@/utils/formatters";
import { Droplets, Flame, Footprints, Moon } from "lucide-react";

export function getHealthOverviewMetrics(latest: {
  sleep: HealthEntry | undefined;
  steps: HealthEntry | undefined;
  calories: HealthEntry | undefined;
  water: HealthEntry | undefined;
}) {
  return [
    {
      title: "Sleep",
      value: latest.sleep ? `${latest.sleep.value}h` : "—",
      target: "8h daily goal",
      progress: latest.sleep ? Math.round((latest.sleep.value / 8) * 100) : 0,
      trend: 5,
      icon: Moon,
      color: "text-chart-1",
    },
    {
      title: "Steps",
      value: latest.steps ? latest.steps.value.toLocaleString() : "—",
      target: "10,000 daily goal",
      progress: latest.steps
        ? Math.round((latest.steps.value / 10000) * 100)
        : 0,
      trend: 12,
      icon: Footprints,
      color: "text-chart-2",
    },
    {
      title: "Calories",
      value: latest.calories ? latest.calories.value.toLocaleString() : "—",
      target: "2,200 daily goal",
      progress: latest.calories
        ? Math.round((latest.calories.value / 2200) * 100)
        : 0,
      trend: -3,
      icon: Flame,
      color: "text-chart-3",
    },
    {
      title: "Water",
      value: latest.water ? `${latest.water.value}L` : "—",
      target: "3L daily goal",
      progress: latest.water ? Math.round((latest.water.value / 3) * 100) : 0,
      trend: 8,
      icon: Droplets,
      color: "text-info",
    },
  ];
}

export function getDateLogMap(logs: MedicineLog[], selectedDate: string) {
  const map = new Map<string, boolean>();
  for (const log of logs) {
    if (log.scheduledDate === selectedDate) map.set(log.medicineId, true);
  }
  return map;
}

export function getStreakData(medicinesCount: number, logs: MedicineLog[]) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = toDateStr(new Date(+new Date() - (6 - i) * 86400000));
    const total = medicinesCount;
    const taken = logs.filter((l) => l.scheduledDate === d).length;
    return { date: d, taken, total };
  });
}

export function shiftDate(dateStr: string, dir: -1 | 1) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return toDateStr(new Date(y, m - 1, d + dir));
}

export function getLatestByType(entries: HealthEntry[], type: string) {
  return entries
    .filter((e) => e.type === type)
    .sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return dateB - dateA;
    })[0];
}

export function toDateKey(ts: string | number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function buildWeeklyData(entries: HealthEntry[]) {
  // Group entries by calendar day (not exact timestamp)
  const byDay = new Map<string, HealthEntry[]>();
  for (const entry of entries) {
    const key = toDateKey(entry.createdAt);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key)!.push(entry);
  }

  // Sort days and take the last 7
  const sortedDays = [...byDay.keys()].sort().slice(-7);

  return sortedDays.map((dateKey) => {
    const dayEntries = byDay.get(dateKey)!;
    // Use the first entry's timestamp just to format the weekday label
    const label = new Date(dayEntries[0].createdAt).toLocaleDateString(
      "en-US",
      {
        weekday: "short",
      },
    );
    const get = (type: string) =>
      dayEntries.find((e) => e.type === type)?.value ?? 0;
    return {
      day: label,
      sleep: get("sleep"),
      steps: get("steps"),
      calories: get("calories"),
      water: get("water"),
    };
  });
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

export function formatWorkoutDate(dateValue: number) {
  return formatDate(dateValue, { includeWeekday: true });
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
  const labels = days.map((day) => day.toLocaleDateString("en-US", { weekday: "narrow" }));
  return { values, labels };
}
