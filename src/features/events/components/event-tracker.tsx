"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { useMobileContext } from "@/contexts/mobile-context";
import { useEmptyStateVisible } from "@/hooks/useEmptyStateVisible";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { useDeleteEvent } from "../hooks/mutations";
import { parseISO } from "date-fns";
import { Calendar, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useEvents } from "../hooks/queries";
import { Event, EventCategory } from "../types";
import { EventFilters } from "./event-filters";
import { EventTimeline } from "./event-timeline";
import { EventTrackerSkeleton } from "./event-tracker-skeleton";

type EventTab = "upcoming" | "past";

export default function EventTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const { isMobile } = useMobileContext();
  // The empty state has its own add button, so skip the FAB while it shows.
  const hasEmptyState = useEmptyStateVisible();
  const isLoading = isNavigating;
  const currentEmail = useCurrentEmail();
  const { toast } = useToast();
  const { events, isLoading: eventsLoading } = useEvents({ userEmail: currentEmail });
  const deleteEvent = useDeleteEvent();
  const [activeTab, setActiveTab] = useState<EventTab>("upcoming");
  const [selectedCategory, setSelectedCategory] = useState<
    EventCategory | "all"
  >("all");
  const [selectedImpact, setSelectedImpact] = useState<string | "all">("all");
  // TabbedCarousel (Embla) keeps all slides mounted at once, so both
  // tabs' card lists would otherwise render simultaneously regardless of
  // which is active. Render a tab's content only once it has been visited
  // (and keep it mounted afterwards) instead of always rendering both.
  const [visitedTabs, setVisitedTabs] = useState<Set<EventTab>>(
    () => new Set(["upcoming"]),
  );

  useEffect(() => {
    setVisitedTabs((prev) =>
      prev.has(activeTab) ? prev : new Set(prev).add(activeTab),
    );
  }, [activeTab]);

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    return events.filter((event: Event) => {
      const matchesCategory =
        selectedCategory === "all" || event.category === selectedCategory;
      const matchesImpact =
        selectedImpact === "all" ||
        event.impactLevel === Number(selectedImpact);
      return matchesCategory && matchesImpact;
    });
  }, [events, selectedCategory, selectedImpact]);

  const { upcomingEvents, pastEvents } = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return {
      upcomingEvents: filteredEvents
        .filter((e) => parseISO(e.startDate) >= now)
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
      pastEvents: filteredEvents.filter((e) => parseISO(e.startDate) < now),
    };
  }, [filteredEvents]);

  if (eventsLoading) return <EventTrackerSkeleton />;

  const openCreateDialog = () => {
    navigate("/events/add");
  };

  const openEditDialog = (event: Event) => {
    navigate(`/events/edit/${event.id}`);
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      await deleteEvent.mutateAsync(id);
      toast({
        title: "Event deleted",
        description: "The event has been removed from your timeline.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete event",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while deleting the event.",
      });
    }
  };

  const tabs = [
    {
      value: "upcoming" as EventTab,
      label: `Upcoming (${upcomingEvents.length})`,
    },
    { value: "past" as EventTab, label: `Past (${pastEvents.length})` },
  ];

  // With no events at all there is nothing to filter, so no tabs or filter row.
  const hasData = (events?.length ?? 0) > 0;

  const filters = hasData ? (
    <EventFilters
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
      selectedImpact={selectedImpact}
      onImpactChange={setSelectedImpact}
    />
  ) : null;

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Events Tracker"
          description="Track key milestones and contextual life events."
          className="mb-0"
        />
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
          {hasData && (
          <NavTabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as EventTab)}
            tabs={tabs}
          />
          )}
          {isMobile === false && (
            <Button
              onClick={() => {
                navigate("/events/add");
              }}
              disabled={isLoading}
              className="gap-2 min-w-35"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" aria-hidden="true" />
                  Add New
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
      >
        <TabbedCarousel
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as EventTab)}
          tabs={tabs}
          swipeable={hasData}
        >
          {/* Upcoming */}
          <div className="size-full flex flex-col overflow-hidden">
            {filters}
            <div className="flex-1 overflow-y-auto no-scrollbar">
              {visitedTabs.has("upcoming") &&
                (upcomingEvents.length > 0 ? (
                  <EventTimeline
                    events={upcomingEvents}
                    onEdit={openEditDialog}
                    onDelete={handleDeleteEvent}
                    sortDirection="asc"
                  />
                ) : (
                  <EmptyState
                    icon={Calendar}
                    centered
                    title="No upcoming events"
                    description="No events scheduled from today onwards. Add one to track what's ahead."
                    isLoading={isLoading}
                    action={{ label: "Add Event", onClick: openCreateDialog }}
                  />
                ))}
            </div>
          </div>

          {/* Past */}
          <div className="size-full flex flex-col overflow-hidden">
            {filters}
            <div className="flex-1 overflow-y-auto no-scrollbar">
              {visitedTabs.has("past") &&
                (pastEvents.length > 0 ? (
                  <EventTimeline
                    events={pastEvents}
                    onEdit={openEditDialog}
                    onDelete={handleDeleteEvent}
                  />
                ) : (
                  <EmptyState
                    icon={Calendar}
                    centered
                    title="No past events"
                    description="No events before today. Your history will appear here."
                    isLoading={isLoading}
                    action={{ label: "Add Event", onClick: openCreateDialog }}
                  />
                ))}
            </div>
          </div>
        </TabbedCarousel>
      </div>

      {isMobile && !hasEmptyState && (
        <Button
          onClick={openCreateDialog}
          disabled={isLoading}
          size="icon"
          className="fixed fab-above-dock right-4 size-14 rounded-2xl shadow-float z-50 [&_svg]:size-6"
          aria-label="Add Event"
        >
          {isLoading ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" aria-hidden="true" />
          )}
        </Button>
      )}
    </div>
  );
}
