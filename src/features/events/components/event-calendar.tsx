import { format, getDaysInMonth, startOfMonth } from "date-fns";

import { Block } from "@/components/ui/plate-parts";
import { cn } from "@/lib/utils";
import type { Event } from "../types";

/** This month at a glance: today on the cut, a line under every day with an event. Beside the list on desktop. */
export function EventCalendar({ events }: { events: Event[] }) {
  const now = new Date();
  const month = format(now, "yyyy-MM");
  const marked = new Set(events.filter((e) => e.startDate.startsWith(month)).map((e) => Number(e.startDate.slice(8, 10))));
  // Weeks start on Monday.
  const blanks = (startOfMonth(now).getDay() + 6) % 7;

  return (
    <Block title={format(now, "MMMM")} className="max-lg:hidden" data-cy="events-calendar">
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => (
          <small key={i} aria-hidden="true" className="text-[0.8125rem] text-muted-foreground">{day}</small>
        ))}
        {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: getDaysInMonth(now) }, (_, i) => i + 1).map((day) => (
          <span
            key={day}
            aria-current={day === now.getDate() ? "date" : undefined}
            aria-label={marked.has(day) ? `${day}, has an event` : undefined}
            className={cn("relative mx-auto grid size-10 place-items-center font-medium tabular-nums", day === now.getDate() && "slant-both bg-primary font-bold text-primary-foreground")}
          >
            {day}
            {marked.has(day) && <i aria-hidden="true" className={cn("absolute bottom-1 h-1 w-4 -skew-x-30", day === now.getDate() ? "bg-primary-foreground" : "bg-primary")} />}
          </span>
        ))}
      </div>
    </Block>
  );
}
