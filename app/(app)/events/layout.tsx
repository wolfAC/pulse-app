import type { ReactNode } from "react";
import { AreaRoutes } from "@/components/layout/area-routes";
import EventTracker from "@/features/events/components/event-tracker";

export default function EventsLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <AreaRoutes screen={<EventTracker />} modal={modal}>
      {children}
    </AreaRoutes>
  );
}
