import { Bell, Briefcase, Heart, User, Wallet, Zap, type LucideIcon } from "lucide-react";
import { differenceInCalendarDays, parseISO } from "date-fns";

import { Row } from "@/components/ui/plate-parts";
import { capitalizeFirst } from "@/lib/utils";
import { EVENT_CATEGORIES, IMPACT_LEVEL_CONFIG } from "../constants";
import { formatClock } from "../lib/event-utils";
import type { Event, EventCategory } from "../types";

export const EVENT_CATEGORY_ICONS: Record<EventCategory, LucideIcon> = {
  personal: User,
  career: Briefcase,
  finance: Wallet,
  health: Heart,
  productivity: Zap,
};

/** "25 December", with the year when it is not this one. */
const eventDay = (iso: string) => {
  const d = parseISO(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
};

/** "Today, 6 PM", "Wednesday", "5 January to 7 January". */
function when({ startDate, endDate, startTime }: Event) {
  const away = differenceInCalendarDays(parseISO(startDate), new Date());
  const start = away === 0 ? "Today" : away > 0 && away < 7 ? parseISO(startDate).toLocaleDateString("en-GB", { weekday: "long" }) : eventDay(startDate);
  const range = endDate && endDate.slice(0, 10) !== startDate.slice(0, 10) ? `${start} to ${eventDay(endDate)}` : start;
  return startTime ? `${range}, ${formatClock(startTime).replace(":00", "")}` : range;
}

export function EventRow({ event, onOpen }: { event: Event; onOpen: () => void }) {
  const category = EVENT_CATEGORIES.find((c) => c.value === event.category);
  const reminders = event.reminders?.length ?? 0;
  const impact = event.impactLevel >= 4 ? IMPACT_LEVEL_CONFIG[event.impactLevel]?.label : undefined;

  return (
    <Row
      data-cy="event-row"
      icon={EVENT_CATEGORY_ICONS[event.category] ?? User}
      title={capitalizeFirst(event.title)}
      sub={
        <span className="flex flex-wrap items-center gap-x-2.5">
          <span>{when(event)}</span>
          {reminders > 0 && (
            <span className="flex items-center gap-1" data-cy="event-card-reminders" aria-label={`${reminders} ${reminders === 1 ? "reminder" : "reminders"}`}>
              <Bell className="size-3.5" aria-hidden="true" />
              {reminders}
            </span>
          )}
          {impact && <span>{impact} impact</span>}
        </span>
      }
      value={<span className="text-[0.9375rem] font-normal tracking-normal text-muted-foreground">{category?.label ?? capitalizeFirst(event.category ?? "")}</span>}
      onOpen={onOpen}
      openLabel={`Edit ${event.title}`}
      openCy="event-edit-trigger"
    />
  );
}
