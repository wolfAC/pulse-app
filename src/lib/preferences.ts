/**
 * Preferences Service
 * Handles lightweight, instant-load user preferences using localStorage.
 */

import { UserPreference } from "@/db/types";

const PREF_KEY = "pulse_user_prefs";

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
   * Get all preferences
   */
  get(): UserPreference {
    try {
      const stored = localStorage.getItem(PREF_KEY);
      if (!stored) return { ...DEFAULT_PREFS };
      return { ...DEFAULT_PREFS, ...JSON.parse(stored) };
    } catch {
      // Error reading preferences from localStorage
      return { ...DEFAULT_PREFS };
    }
  },

  /**
   * Update a specific preference
   */
  set<K extends keyof UserPreference>(
    key: K,
    value: UserPreference[K],
  ): UserPreference {
    try {
      const current = this.get();
      const updated = { ...current, [key]: value };
      localStorage.setItem(PREF_KEY, JSON.stringify(updated));
      return updated;
    } catch {
      // Error saving preference to localStorage
      return this.get();
    }
  },

  /**
   * Reset preferences to default
   */
  reset(): UserPreference {
    localStorage.removeItem(PREF_KEY);
    return { ...DEFAULT_PREFS };
  },
};
