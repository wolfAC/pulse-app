"use client";

import { useRouter, useParams } from "next/navigation";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import { EventFormDialog } from "@/features/events/components/event-form-dialog";
import { useEvents, useEvent } from "@/features/events/hooks/useEvents";
import { setLoading } from "@/store/slices/app";
import type { Event } from "@/features/events/types";

export default function EditEventPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const dispatch = useDispatch();
  const { addEvent } = useEvents();
  const { event, isLoading: isFetching } = useEvent(id);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (eventData: Partial<Event>) => {
    await addEvent(eventData);
    router.replace("/events");
  };

  if (!event || isFetching) return null;

  return (
    <EventFormDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace("/events");
      }}
      event={event}
      onSave={handleSave}
    />
  );
}
