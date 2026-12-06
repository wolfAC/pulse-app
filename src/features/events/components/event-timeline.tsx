import { Event } from "../types";
import { EventCard } from "./event-card";
import { formatEventDate } from "../lib/event-utils";

interface TimelineGroupProps {
  date: string;
  events: Event[];
  onEdit: (event: Event) => void;
  onDelete: (id: string) => void;
}

function TimelineGroup({ date, events, onEdit, onDelete }: TimelineGroupProps) {
  return (
    <div className="relative pl-8 pb-8 pt-1 last:pb-0">
      {/* Vertical Line */}
      <div className="absolute left-2.75 top-2 bottom-2 w-px bg-border" aria-hidden="true" />

      {/* Marker + date label pin together to the top of the scroll
          container while this group's events are in view. The wrapper's
          `sticky` makes it the dot's new containing block, so `-left-8`
          compensates for the group's `pl-8` to keep the dot on the line. */}
      <div className="glass sticky top-0 z-20 mb-4 flex items-center gap-3 rounded-xl px-3 py-1.5">
        <div className="absolute -left-8 z-10 size-6 rounded-full bg-background ring-1 ring-border flex items-center justify-center" aria-hidden="true">
          <div className="size-2.5 rounded-full bg-primary ring-4 ring-primary/15" />
        </div>
        <h3 className="text-[0.9375rem] font-semibold tracking-tight text-foreground">{formatEventDate(date)}</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {events.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </div>
  );
}

export const EventTimeline = ({
  events,
  onEdit,
  onDelete,
  sortDirection = "desc",
}: {
  events: Event[];
  onEdit: (event: Event) => void;
  onDelete: (id: string) => void;
  /** "asc" for soonest-first (Upcoming), "desc" for most-recent-first (Past/All). */
  sortDirection?: "asc" | "desc";
}) => {
  if (events.length === 0) return null;

  // This should actually be pre-grouped by a helper in the page component
  // but we'll implement it here for robustness
  const grouped = Object.entries(
    events.reduce((acc: Record<string, Event[]>, event) => {
      const d = event.startDate.split("T")[0];
      if (!acc[d]) acc[d] = [];
      acc[d].push(event);
      return acc;
    }, {}),
  ).sort((a, b) =>
    sortDirection === "asc" ? a[0].localeCompare(b[0]) : b[0].localeCompare(a[0]),
  );

  return (
    <div className="space-y-6 pb-4">
      {grouped.map(([date, events]) => (
        <TimelineGroup
          key={date}
          date={date}
          events={events}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
};
