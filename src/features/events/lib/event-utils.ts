import { format, parseISO, isSameDay } from "date-fns";
import { Event } from "@/features/events/types";

export const formatEventDate = (date: string) => {
  return format(parseISO(date), "PPP");
};

export const formatEventRange = (start: string, end?: string) => {
  if (!end) return formatEventDate(start);
  if (isSameDay(parseISO(start), parseISO(end))) {
    return formatEventDate(start);
  }
  return `${format(parseISO(start), "PPP")} – ${format(parseISO(end), "PPP")}`;
};

export const groupEventsByDate = (events: Event[]) => {
  const groups: Record<string, Event[]> = {};

  events.forEach(event => {
    const dateKey = format(parseISO(event.startDate), "yyyy-MM-dd");
    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push(event);
  });

  return Object.entries(groups)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, events]) => ({ date, events }));
};
