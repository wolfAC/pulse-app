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
  ): Promise<string> {
    const id = generateId();
    const now = new Date().toISOString();
    await typedDb.events.add({
      ...event,
      id,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as DbEvent);
    return id;
  },

  async updateEvent(
    id: string,
    updates: Partial<DbEvent>,
  ): Promise<boolean> {
    const updated = await typedDb.events.update(id, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
    return updated > 0;
  },

  async deleteEvent(id: string): Promise<void> {
    return await typedDb.events.delete(id);
  },
};
