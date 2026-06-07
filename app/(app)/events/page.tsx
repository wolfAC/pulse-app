"use client";

import { useOpenFromSearch } from '@/hooks/useOpenFromSearch'
import { MODULE_MODAL_PATH } from '@/lib/search/routeMap'
import EventTracker from "@/features/events/components/event-tracker";

export default function EventsPage() {
  useOpenFromSearch(MODULE_MODAL_PATH.event)
  return <EventTracker />;
}
