"use client";

import { EventDialog } from "@/features/events/components/event-dialog";
import { useEvent } from "@/features/events/hooks/queries";
import type { Event } from "@/features/events/types";
import { useUpdateEvent } from "@/features/events/hooks/mutations";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";

export default function EditEventPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const currentEmail = useCurrentEmail();
  const updateEvent = useUpdateEvent();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);
  const { event, isLoading: isFetching } = useEvent(id);

  const handleSave = async (eventData: Partial<Event>) => {
    if (!currentEmail) return;

    try {
      await updateEvent.mutateAsync({ id, updates: eventData });
      toast({
        title: "Event updated",
        description: "Your changes to the event have been saved.",
      });
      setOpen(false);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update event",
        description: error instanceof Error ? error.message : "Something went wrong while updating the event.",
      });
      throw error;
    }
  };

  if (!event || isFetching) return null;

  return (
    <EventDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
          router.back();
        }
      }}
      event={event}
      onSave={handleSave}
    />
  );
}
