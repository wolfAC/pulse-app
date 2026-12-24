import { parseISO, isSameDay } from "date-fns";
import { Event } from "@/features/events/types";

const toDDMMYYYY = (dateStr: string) => {
  const d = parseISO(dateStr);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
};

/** "14:30" -> "2:30 PM". */
export const formatClock = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

export const formatEventDate = (date: string) => toDDMMYYYY(date);

export const formatEventRange = (start: string, end?: string) => {
  if (!end) return toDDMMYYYY(start);
  if (isSameDay(parseISO(start), parseISO(end))) return toDDMMYYYY(start);
  return `${toDDMMYYYY(start)} – ${toDDMMYYYY(end)}`;
};

export const groupEventsByDate = (events: Event[]) => {
  const groups: Record<string, Event[]> = {};

  events.forEach(event => {
    const d = parseISO(event.startDate);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push(event);
  });

  return Object.entries(groups)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, events]) => ({ date, events }));
};
