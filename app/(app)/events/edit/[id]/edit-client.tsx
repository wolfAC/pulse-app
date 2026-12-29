"use client";

import { EventDialog } from "@/features/events/components/event-dialog";
import { useEvent } from "@/features/events/hooks/queries";
import type { Event } from "@/features/events/types";
import { useDeleteEvent, useUpdateEvent } from "@/features/events/hooks/mutations";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { useEffect, useRef, useState } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";

export default function EditEventPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const currentEmail = useCurrentEmail();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  // Set while deleting, so the missing event is not reported as not found.
  const deleted = useRef(false);
  const { toast } = useToast();
  const [open, setOpen] = useState(true);
  const { event, isLoading: isFetching } = useEvent(id);

  useEffect(() => {
    if (!isFetching && !event && !deleted.current) {
      toast({
        variant: "destructive",
        title: "Event not found",
        description: "This event may have already been deleted.",
      });
      router.back();
    }
  }, [isFetching, event, router, toast]);

  const handleSave = async (eventData: Partial<Event>) => {
    if (!currentEmail) return;

    try {
      await updateEvent.mutateAsync({ id, updates: eventData });
      toast({
        title: "Event updated",
        description: "Your changes to the event have been saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to update event",
        description: error instanceof Error ? error.message : "Something went wrong while updating the event.",
      });
      throw error;
    }
  };

  const handleDelete = async () => {
    deleted.current = true;
    try {
      await deleteEvent.mutateAsync(id);
      toast({ title: "Event deleted", description: "The event has been removed from your timeline." });
      router.back();
    } catch (error) {
      deleted.current = false;
      toast({
        variant: "destructive",
        title: "Failed to delete event",
        description: error instanceof Error ? error.message : "Something went wrong while deleting the event.",
      });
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
      onDelete={handleDelete}
    />
  );
}
