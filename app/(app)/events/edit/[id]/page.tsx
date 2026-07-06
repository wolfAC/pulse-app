"use client";

import { EventDialog } from "@/features/events/components/event-dialog";
import { useEvent } from "@/features/events/hooks/useEvents";
import type { Event } from "@/features/events/types";
import { eventsRepo } from "@/repositories/eventsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEditParam } from "@/hooks/useEditParam";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useAppContext } from "@/contexts/app-context";
import { useToast } from "@/hooks/use-toast";

export default function EditEventPage() {
  const router = useRouter();
  const id = useEditParam() ?? "";
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);
  const { event, isLoading: isFetching } = useEvent(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  useEffect(() => {
    if (!isFetching && !event) {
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
      await eventsRepo.updateEvent(id, eventData);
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

  if (!event || isFetching) return null;

  return (
    <EventDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
          dispatch(setLoading(false));
          router.back();
        }
      }}
      event={event}
      onSave={handleSave}
    />
  );
}
