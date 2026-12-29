import { get, set } from "idb-keyval";

import { currentAccent } from "@/lib/prefs/accents";
import { DEFAULT_PREFS, type Prefs } from "@/lib/prefs/types";

const PREFS_KEY = "pulse-prefs";

/**
 * Prefs Repository
 * The only module allowed to touch device preference storage (IndexedDB via idb-keyval).
 */
export const prefsRepo = {
  async getPrefs(): Promise<Prefs> {
    const stored = await get<Partial<Prefs>>(PREFS_KEY);
    const prefs = { ...DEFAULT_PREFS, ...stored };
    prefs.primaryColor = currentAccent(prefs.primaryColor);
    // The "minimal" size was removed; its nearest is "compact".
    if ((prefs.uiScale as string) === "minimal") prefs.uiScale = "compact";
    return prefs;
  },

  async updatePrefs(patch: Partial<Prefs>): Promise<Prefs> {
    const next = { ...(await this.getPrefs()), ...patch };
    await set(PREFS_KEY, next);
    return next;
  },
};
