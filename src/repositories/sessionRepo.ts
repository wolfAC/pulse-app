import { del, get, set } from "idb-keyval";

const SESSION_KEY = "pulse-session";

interface StoredSession {
  email: string;
}

/**
 * Session Repository
 * Remembers which account is signed in on this device so local (PIN) sessions survive reloads.
 * Writes are awaited before the auth query changes, so a reload can never resurrect a session.
 */
export const sessionRepo = {
  async getEmail(): Promise<string | null> {
    return (await get<StoredSession>(SESSION_KEY))?.email ?? null;
  },

  async setEmail(email: string): Promise<void> {
    await set(SESSION_KEY, { email } satisfies StoredSession);
  },

  async clear(): Promise<void> {
    await del(SESSION_KEY);
  },
};
