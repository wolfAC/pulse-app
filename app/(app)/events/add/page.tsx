"use client";

import { useCloseRoute } from "@/hooks/use-close-route";
import { toLocalDateKey } from "@/utils/date-key";
import { EventDialog } from "@/features/events/components/event-dialog";
import type { Event } from "@/features/events/types";
import { useCreateEvent } from "@/features/events/hooks/mutations";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";

export default function AddEventPage() {
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const createEvent = useCreateEvent();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  const handleSave = async (eventData: Partial<Event>) => {
    if (!currentEmail) return;

    try {
      const { isDuplicate } = await createEvent.mutateAsync({
        title: eventData.title ?? "Untitled Event",
        description: eventData.description ?? "",
        category: eventData.category ?? "personal",
        startDate: eventData.startDate ?? toLocalDateKey(Date.now()),
        endDate: eventData.endDate,
        startTime: eventData.startTime,
        reminders: eventData.reminders ?? [],
        tags: eventData.tags ?? [],
        impactLevel: eventData.impactLevel ?? 3,
        userEmail: currentEmail,
      });
      if (isDuplicate) {
        toast({
          variant: "default",
          title: "Record Updated",
          description: "An event with the same title on this date already existed and was updated.",
        });
      } else {
        toast({
          title: "Event added",
          description: "Your event has been added to the timeline.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add event",
        description: error instanceof Error ? error.message : "Something went wrong while adding the event.",
      });
      throw error;
    }
  };

  return (
    <EventDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
          close();
        }
      }}
      event={undefined}
      onSave={handleSave}
    />
  );
}
