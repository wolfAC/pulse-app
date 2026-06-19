"use client";

import { EventDialog } from "@/features/events/components/event-dialog";
import type { Event } from "@/features/events/types";
import { eventsRepo } from "@/repositories/eventsRepo";
import { setLoading } from "@/store/slices/app";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useAppContext } from "@/contexts/app-context";
import { useToast } from "@/hooks/use-toast";

export default function AddEventPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const { toast } = useToast();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    dispatch(setLoading(false));
  }, [dispatch]);

  const handleSave = async (eventData: Partial<Event>) => {
    if (!currentEmail) return;

    try {
      const { isDuplicate } = await eventsRepo.createEvent({
        title: eventData.title ?? "Untitled Event",
        description: eventData.description ?? "",
        category: eventData.category ?? "personal",
        startDate: eventData.startDate ?? new Date().toISOString().split("T")[0],
        endDate: eventData.endDate,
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
      setOpen(false);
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
          dispatch(setLoading(false));
          router.back();
        }
      }}
      event={undefined}
      onSave={handleSave}
    />
  );
}
