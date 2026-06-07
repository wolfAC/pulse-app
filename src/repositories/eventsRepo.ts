import { typedDb } from "../db/dexie";
import { Event as DbEvent } from "../db/types";
import { generateId } from "../lib/utils";

/**
 * Events Repository
 * Handles data access for the events table.
 */
export const eventsRepo = {
  async getEvents(userEmail?: string): Promise<DbEvent[]> {
    if (userEmail) {
      return await typedDb.events.where("userEmail").equals(userEmail).toArray();
    }
    return await typedDb.events.toArray();
  },

  async getEventById(id: string): Promise<DbEvent | undefined> {
    return await typedDb.events.get(id);
  },

  async createEvent(
    event: Omit<DbEvent, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<{ id: string, isDuplicate: boolean }> {
    const id = generateId();
    const now = Date.now();

    const { generateEventKey } = await import("@/lib/validation/duplicate-checks/event.validator");
    const eventKey = generateEventKey(event.title as string, event.startDate as string);

    const existing = await typedDb.events.where("eventKey").equals(eventKey).first();

    if (existing) {
      // Upsert strategy: update existing record instead of inserting duplicate
      await typedDb.events.update(existing.id, {
        ...event,
        updatedAt: now,
      });
      return { id: existing.id, isDuplicate: true };
    }

    await typedDb.events.add({
      ...event,
      id,
      eventKey,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as DbEvent);
    return { id, isDuplicate: false };
  },

  async updateEvent(
    id: string,
    updates: Partial<DbEvent>,
  ): Promise<boolean> {
    const updated = await typedDb.events.update(id, {
      ...updates,
      updatedAt: Date.now(),
    });
    return updated > 0;
  },

  async deleteEvent(id: string): Promise<void> {
    return await typedDb.events.delete(id);
  },
};
