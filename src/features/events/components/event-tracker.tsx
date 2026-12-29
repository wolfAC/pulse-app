"use client";

import { usePopOpen } from "@/hooks/use-pop";
import { PlateScreen, type Lead } from "@/components/layout/plate-screen";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Block } from "@/components/ui/plate-parts";
import { ScreenSkeleton } from "@/components/ui/screen-skeleton";
import { useEventsLead } from "@/features/navigation/hooks/use-area-leads";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { format, parseISO, startOfDay } from "date-fns";
import { Calendar, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useEvents } from "../hooks/queries";
import type { Event, EventCategory } from "../types";
import { EventCalendar } from "./event-calendar";
import { EventFilters } from "./event-filters";
import { EventRow } from "./event-row";

type EventTab = "upcoming" | "past";

const TABS: { value: EventTab; label: string; dataCy: string }[] = [
  { value: "upcoming", label: "Upcoming", dataCy: "events-tab-upcoming" },
  { value: "past", label: "Past", dataCy: "events-tab-past" },
];
const EMPTY: Record<EventTab, { title: string; description: string }> = {
  upcoming: { title: "No upcoming events", description: "Add one to see what is ahead." },
  past: { title: "No past events", description: "Events from before today wait here." },
};

const sortKey = (e: Event) => `${e.startDate}${e.startTime ?? ""}`;

function pastLead(past: Event[]): Lead {
  const month = format(new Date(), "yyyy-MM");
  const inMonth = past.filter((e) => e.startDate.startsWith(month)).length;
  const last = past[0];
  return {
    value: String(inMonth || past.length),
    label: inMonth ? `${inMonth === 1 ? "event" : "events"} in ${format(new Date(), "MMMM")}` : `past ${past.length === 1 ? "event" : "events"}`,
    note: last ? `${last.title} was the last` : undefined,
  };
}

export default function EventTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const currentEmail = useCurrentEmail();
  const { events, isLoading } = useEvents({ userEmail: currentEmail });
  const upcomingLead = useEventsLead();
  const [tab, setTab] = useState<EventTab>("upcoming");
  const [filtersOpen, setFiltersOpen] = usePopOpen("filter");
  const [category, setCategory] = useState<EventCategory | "all">("all");
  const [impact, setImpact] = useState("all");

  if (isLoading) return <ScreenSkeleton />;

  const today = startOfDay(new Date());
  const isPast = (e: Event) => parseISO(e.startDate) < today;
  const inTab = events.filter((e) => isPast(e) === (tab === "past"));
  const shown = inTab
    .filter((e) => (category === "all" || e.category === category) && (impact === "all" || e.impactLevel === Number(impact)))
    .sort((a, b) => (tab === "past" ? sortKey(b).localeCompare(sortKey(a)) : sortKey(a).localeCompare(sortKey(b))));
  const filtered = category !== "all" || impact !== "all";
  const add = { label: "Add event", onClick: () => navigate("/events/add"), disabled: isNavigating, dataCy: "events" };

  return (
    <PlateScreen
      lead={tab === "past" ? pastLead(events.filter(isPast).sort((a, b) => sortKey(b).localeCompare(sortKey(a)))) : upcomingLead}
      tabs={TABS}
      value={tab}
      onValueChange={setTab}
      add={add}
      tools={
        events.length > 0 && (
          <Button variant="ghost" size="icon" aria-label="Filter events" data-cy="events-filter-button" className={filtered ? "text-primary" : undefined} onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal aria-hidden="true" />
          </Button>
        )
      }
    >
      {shown.length === 0 ? (
        inTab.length > 0 ? (
          <EmptyState icon={Calendar} title="Nothing matches" description="Change the filter to see more." />
        ) : (
          <EmptyState icon={Calendar} {...EMPTY[tab]} isLoading={isNavigating} action={{ label: "Add event", onClick: add.onClick }} />
        )
      ) : (
        <Block lifted>
          {shown.map((event) => (
            <EventRow key={event.id} event={event} onOpen={() => navigate(`/events/edit/${event.id}`)} />
          ))}
        </Block>
      )}
      {shown.length > 0 && <EventCalendar events={events} />}
      <EventFilters open={filtersOpen} onOpenChange={setFiltersOpen} category={category} onCategoryChange={setCategory} impact={impact} onImpactChange={setImpact} />
    </PlateScreen>
  );
}
