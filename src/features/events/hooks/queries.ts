import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { eventsRepo } from "@/repositories/eventsRepo";

import { Event as EventType } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.events.all`.

type DbEvent = NonNullable<Awaited<ReturnType<typeof eventsRepo.getEventById>>>;

const toEvent = (event: DbEvent): EventType =>
  ({
    ...event,
    category: event.category as EventType["category"],
    impactLevel: event.impactLevel as EventType["impactLevel"],
  }) as EventType;

export function useEvents({ userEmail }: { userEmail?: string } = {}) {
  const query = useQuery({
    queryKey: keys.events.list(userEmail ?? ""),
    queryFn: () => eventsRepo.getEvents(userEmail),
    enabled: !!userEmail,
    ...localQueryOptions,
    select: (data) => [...data].sort((a, b) => b.startDate.localeCompare(a.startDate)).map(toEvent),
  });
  // No email → empty list, not loading (matches the previous behaviour).
  return { events: query.data ?? [], isLoading: !!userEmail && query.isPending };
}

export function useEvent(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.events.detail(id ?? ""),
    queryFn: async () => (await eventsRepo.getEventById(id as string)) ?? null,
    enabled: !!id,
    ...localQueryOptions,
    select: (data) => (data ? toEvent(data) : null),
  });
  return { event: query.data ?? undefined, isLoading: query.isPending };
}
