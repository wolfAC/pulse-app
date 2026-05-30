"use client";

import { EventDialog } from "@/features/events/components/event-dialog";
import type { Event } from "@/features/events/types";
import { eventsRepo } from "@/repositories/eventsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useAppContext } from "@/contexts/app-context";

export default function AddEventPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const [open, setOpen] = useState(true);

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
    router.back();
  };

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
      event={undefined}
      onSave={handleSave}
    />
  );
}
