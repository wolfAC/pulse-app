"use client";

import { EventFormDialog } from "@/features/events/components/event-form-dialog";
import { useEvent } from "@/features/events/hooks/useEvents";
import type { Event } from "@/features/events/types";
import { eventsRepo } from "@/repositories/eventsRepo";
import { RootState } from "@/store";
import { setLoading } from "@/store/slices/app";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

export default function EditEventPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const dispatch = useDispatch();
  const [open, setOpen] = useState(true);
  const { event, isLoading: isFetching } = useEvent(id);
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (eventData: Partial<Event>) => {
    if (!currentEmail) return;

    await eventsRepo.updateEvent(id, eventData);
    setOpen(false);
    router.replace("/events");
  };

  if (!event || isFetching) return null;

  return (
    <EventFormDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.replace("/events");
      }}
      event={event}
      onSave={handleSave}
    />
  );
}
