import type { AIChatRecord } from "@/db/types";
import { typedDb } from "../db/dexie";

/** Most conversations kept per person; the oldest are dropped when a new one pushes past this. */
export const AI_CHATS_MAX = 50;

/**
 * Saved assistant conversations. They stay on this device: the table is not part of Drive sync
 * or the JSON export, and "clear all data" in Settings empties it with every other table.
 */
export const aiChatsRepo = {
  /** A person's conversations, newest first. */
  async getAll(userEmail: string): Promise<AIChatRecord[]> {
    const rows = await typedDb.aiChats.where("userEmail").equals(userEmail).toArray();
    return rows.sort((a, b) => b.updatedAt - a.updatedAt);
  },

  async get(id: string): Promise<AIChatRecord | undefined> {
    return typedDb.aiChats.get(id);
  },

  /** Creates the conversation or replaces it with the same id, then trims the oldest past the cap. */
  async save(record: AIChatRecord): Promise<void> {
    await typedDb.aiChats.put(record);
    const all = await typedDb.aiChats.where("userEmail").equals(record.userEmail).toArray();
    if (all.length <= AI_CHATS_MAX) return;
    const stale = all.sort((a, b) => b.updatedAt - a.updatedAt).slice(AI_CHATS_MAX);
    await typedDb.aiChats.bulkDelete(stale.map((c) => c.id));
  },

  async remove(id: string): Promise<void> {
    await typedDb.aiChats.delete(id);
  },

  async clear(userEmail: string): Promise<void> {
    await typedDb.aiChats.where("userEmail").equals(userEmail).delete();
  },
};
