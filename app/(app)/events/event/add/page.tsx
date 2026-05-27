"use client";

import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { EventFormDialog } from "@/features/events/components/event-form-dialog";
import { useEvents } from "@/features/events/hooks/useEvents";
import { setLoading } from "@/store/slices/app";
import type { RootState } from "@/store/index";
import type { Event } from "@/features/events/types";

export default function AddEventPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { addEvent } = useEvents();
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (eventData: Partial<Event>) => {
    if (!currentEmail) return;
    await addEvent(eventData);
    router.replace("/events");
  };

  return (
    <EventFormDialog
      open={true}
      onOpenChange={(open) => {
        if (!open) router.replace("/events");
      }}
      event={undefined}
      onSave={handleSave}
    />
  );
}
