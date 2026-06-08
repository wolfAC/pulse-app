"use client";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import { useAppLoading } from "@/hooks/use-app-loading";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { setLoading } from "@/store/slices/app";
import { Calendar, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useEvents } from "../hooks/useEvents";
import { Event, EventCategory } from "../types";
import { EventFilters } from "./event-filters";
import { EventTimeline } from "./event-timeline";
import { eventsRepo } from "@/repositories/eventsRepo";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { EmptyState } from "@/src/components/ui/empty-state";

export default function EventTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const isLoading = useAppLoading();
  const currentEmail = useCurrentEmail();
  const { events } = useEvents({ userEmail: currentEmail });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    EventCategory | "all"
  >("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    return events.filter((event: Event) => {
      const matchesSearch =
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.tags.some((t) =>
          t.toLowerCase().includes(searchQuery.toLowerCase()),
        );

      const matchesCategory =
        selectedCategory === "all" || event.category === selectedCategory;
      const matchesTag =
        selectedTag === "all" || event.tags.includes(selectedTag);

      return matchesSearch && matchesCategory && matchesTag;
    });
  }, [events, searchQuery, selectedCategory, selectedTag]);

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    events?.forEach((e: Event) => e.tags.forEach((t) => tags.add(t)));
    return Array.from(tags);
  }, [events]);

  const openCreateDialog = () => {
    dispatch(setLoading(true));
    router.push("/events/add");
  };

  const openEditDialog = (event: Event) => {
    dispatch(setLoading(true));
    router.push(`/events/edit/${event.id}`);
  };

  const handleDeleteEvent = async (id: string) => {
    await eventsRepo.deleteEvent(id);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Events Tracker"
            description="Track key milestones and contextual life events."
          />
          {isMobile === false && (
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                router.push("/events/add");
              }}
              disabled={isLoading}
              className="gap-2"
              data-cy="goals-create-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" />
                  Add Event
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-hidden no-scrollbar pb-24">
        <TabbedCarousel
          value={selectedCategory}
          onValueChange={setSelectedCategory}
          tabs={[
            { value: "all", label: "All Events" },
            { value: "personal", label: "Personal" },
            { value: "career", label: "Career" },
            { value: "finance", label: "Finance" },
            { value: "health", label: "Health" },
            { value: "productivity", label: "Productivity" },
          ]}
        >
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <EventFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              selectedTag={selectedTag}
              onTagChange={setSelectedTag}
              availableTags={availableTags}
            />
            <div className="pt-6">
              {filteredEvents.length > 0 ? (
                <EventTimeline
                  events={filteredEvents}
                  onEdit={openEditDialog}
                  onDelete={handleDeleteEvent}
                />
              ) : (
                <EmptyState
                  icon={Calendar}
                  title="No events found"
                  description="Try adjusting your filters or create your first event to start tracking your journey."
                  isLoading={isLoading}
                  action={{
                    label: "Create Event",
                    onClick: openCreateDialog,
                  }}
                />
              )}
            </div>
          </div>
        </TabbedCarousel>
      </div>

      {isMobile && (
        <Button
          onClick={openCreateDialog}
          disabled={isLoading}
          size="icon"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          aria-label="Add Event"
        >
          {isLoading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
