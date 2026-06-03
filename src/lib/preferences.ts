/**
 * Preferences Service
 * Handles lightweight, instant-load user preferences using Redux Persist.
 */

import { UserPreference } from "@/db/types";
import { store } from "@/store";
import { setPreferences } from "@/store/slices/app";

const DEFAULT_PREFS: UserPreference = {
  theme: "system",
  locale: "en-US",
  currency: "USD",
  sidebarCollapsed: false,
  onboardingCompleted: false,
  lastSelectedWalletId: null,
};

export const preferences = {
  /**
S   * Get all preferences
   */
  get(): UserPreference {
    const stored = store.getState().app.preferences;
    return { ...DEFAULT_PREFS, ...stored };
  },

  /**
   * Update a specific preference
   */
  set<K extends keyof UserPreference>(
    key: K,
    value: UserPreference[K],
  ): UserPreference {
    const current = this.get();
    const updated = { ...current, [key]: value };
    store.dispatch(setPreferences(updated));
    return updated;
  },

  /**
   * Reset preferences to default
   */
  reset(): UserPreference {
    store.dispatch(setPreferences({}));
    return { ...DEFAULT_PREFS };
  },
};
