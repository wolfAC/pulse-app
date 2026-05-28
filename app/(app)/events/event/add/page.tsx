"use client";

import { EventFormDialog } from "@/features/events/components/event-form-dialog";
import type { Event } from "@/features/events/types";
import { eventsRepo } from "@/repositories/eventsRepo";
import type { RootState } from "@/store/index";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
export default function AddEventPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [open, setOpen] = useState(true);
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (eventData: Partial<Event>) => {
    if (!currentEmail) return;

    await eventsRepo.createEvent({
      title: eventData.title ?? "Untitled Event",
      description: eventData.description ?? "",
      category: eventData.category ?? "personal",
      startDate: eventData.startDate ?? new Date().toISOString().split("T")[0],
      endDate: eventData.endDate,
      tags: eventData.tags ?? [],
      impactLevel: eventData.impactLevel ?? 3,
      userEmail: currentEmail,
    });
    setOpen(false);
    router.replace("/events");
  };

  return (
    <EventFormDialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) router.replace("/events");
      }}
      event={undefined}
      onSave={handleSave}
    />
  );
}
