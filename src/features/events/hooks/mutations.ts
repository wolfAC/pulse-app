import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { eventsRepo } from "@/repositories/eventsRepo";

// Mutation hooks: call the repo, then invalidate. No toasts here — the page owns feedback.

type CreateEventInput = Parameters<typeof eventsRepo.createEvent>[0];
type EventUpdates = Parameters<typeof eventsRepo.updateEvent>[1];

function useInvalidateEvents() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.events.all });
}

export function useCreateEvent() {
  const invalidate = useInvalidateEvents();
  return useMutation({ mutationFn: (input: CreateEventInput) => eventsRepo.createEvent(input), onSuccess: invalidate });
}

export function useUpdateEvent() {
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: EventUpdates }) => eventsRepo.updateEvent(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteEvent() {
  const invalidate = useInvalidateEvents();
  return useMutation({ mutationFn: (id: string) => eventsRepo.deleteEvent(id), onSuccess: invalidate });
}
