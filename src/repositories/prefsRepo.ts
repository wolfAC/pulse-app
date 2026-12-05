import { get, set } from "idb-keyval";

import { DEFAULT_PREFS, type Prefs } from "@/lib/prefs/types";

const PREFS_KEY = "pulse-prefs";
/** Previous default primary; prefs saved while it was the default are moved to the new one. */
const LEGACY_DEFAULT_PRIMARY_COLOR = "oklch(0.65 0.2 250)";

/**
 * Prefs Repository
 * The only module allowed to touch device preference storage (IndexedDB via idb-keyval).
 */
export const prefsRepo = {
  async getPrefs(): Promise<Prefs> {
    const stored = await get<Partial<Prefs>>(PREFS_KEY);
    const prefs = { ...DEFAULT_PREFS, ...stored };
    if (prefs.primaryColor === LEGACY_DEFAULT_PRIMARY_COLOR) {
      prefs.primaryColor = DEFAULT_PREFS.primaryColor;
    }
    return prefs;
  },

  async updatePrefs(patch: Partial<Prefs>): Promise<Prefs> {
    const next = { ...(await this.getPrefs()), ...patch };
    await set(PREFS_KEY, next);
    return next;
  },
};
