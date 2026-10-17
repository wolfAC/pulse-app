import { get, set } from "idb-keyval";

import { DEFAULT_PREFS, type Prefs } from "@/lib/prefs/types";

const PREFS_KEY = "pulse-prefs";

/**
 * Prefs Repository
 * The only module allowed to touch device preference storage (IndexedDB via idb-keyval).
 */
export const prefsRepo = {
  async getPrefs(): Promise<Prefs> {
    const stored = await get<Partial<Prefs>>(PREFS_KEY);
    return { ...DEFAULT_PREFS, ...stored };
  },

  async updatePrefs(patch: Partial<Prefs>): Promise<Prefs> {
    const next = { ...(await this.getPrefs()), ...patch };
    await set(PREFS_KEY, next);
    return next;
  },
};
