import { useLiveQuery } from "dexie-react-hooks";
import { Event as EventType } from "../types";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { eventsRepo } from "@/repositories/eventsRepo";

export function useEvents({ userEmail }: { userEmail?: string } = {}) {
  const currentEmail = useSelector((state: RootState) => state.auth.currentEmail);
  const email = userEmail || currentEmail;

  const events = useLiveQuery(async () => {
    if (!email) return [];
    const data = await eventsRepo.getEvents(email);

    return data
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
      .map(event => ({
        ...event,
        category: event.category as EventType["category"],
        impactLevel: event.impactLevel as EventType["impactLevel"],
      })) as EventType[];

  }, [email]);

  return {
    events: (events || []) as EventType[],
    isLoading: events === undefined,
  };
}

export function useEvent(id: string | undefined) {
  const event = useLiveQuery(async () => {
    if (!id) return null;
    const data = await eventsRepo.getEventById(id);
    if (!data) return null;
    return {
      ...data,
      category: data.category as EventType["category"],
      impactLevel: data.impactLevel as EventType["impactLevel"],
    } as EventType;
  }, [id]);

  return {
    event: event as EventType | undefined,
    isLoading: event === undefined,
  };
}
