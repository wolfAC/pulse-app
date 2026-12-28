"use client";

import { useQueryClient } from "@tanstack/react-query";
import Dexie, { type ObservabilitySet } from "dexie";
import { useEffect } from "react";

import { keys } from "./keys";

/**
 * Dexie table → query key roots it feeds. Every data table also feeds analytics,
 * which aggregates across features.
 */
const TABLE_KEYS: Record<string, readonly (readonly string[])[]> = {
  goals: [keys.goals.all],
  savingsGoals: [keys.goals.all],
  learningItems: [keys.learning.all],
  learningPlans: [keys.learning.all],
  habits: [keys.habits.all],
  habitCheckIns: [keys.habits.all],
  events: [keys.events.all],
  reviews: [keys.performance.all],
  workDays: [keys.performance.all],
  healthEntries: [keys.health.all],
  healthWorkouts: [keys.health.all],
  healthMedicines: [keys.health.all],
  healthMedicineLogs: [keys.health.all],
  transactions: [keys.finance.all],
  wallets: [keys.finance.all],
  budgets: [keys.finance.all],
  categories: [keys.finance.all],
  recurringTransactions: [keys.finance.all],
  loans: [keys.finance.all],
  debts: [keys.finance.all],
  aiMemory: [keys.ai.all],
  aiInsightsCache: [keys.ai.all],
  notifications: [keys.notifications.all],
  analyticsCache: [keys.analytics.all],
  users: [keys.users.all],
};

/** Extracts the table from an observability part key like `idb://PulseFinanceDB/goals/`. */
function tableOf(part: string): string | null {
  const match = /^idb:\/\/[^/]+\/([^/]+)/.exec(part);
  return match ? match[1] : null;
}

/**
 * Bridges Dexie's `storagemutated` event (fired for writes from this tab, workers and other
 * tabs) into query invalidation, so writes that bypass a mutation hook — Drive sync, import,
 * workers — still refresh every screen. Mutation hooks keep invalidating explicitly too.
 */
export function DexieInvalidationBridge() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let pending = new Set<string>();
    let scheduled = false;

    const flush = () => {
      scheduled = false;
      const roots = pending;
      pending = new Set();
      roots.forEach((root) => queryClient.invalidateQueries({ queryKey: [root] }));
    };

    const onMutated = (parts: ObservabilitySet) => {
      for (const part of Object.keys(parts)) {
        const table = tableOf(part);
        const roots = table ? TABLE_KEYS[table] : undefined;
        if (!roots) continue;
        roots.forEach((key) => pending.add(key[0]));
        pending.add(keys.analytics.all[0]);
      }
      if (pending.size && !scheduled) {
        scheduled = true;
        queueMicrotask(flush);
      }
    };

    Dexie.on("storagemutated", onMutated);
    return () => Dexie.on("storagemutated").unsubscribe(onMutated);
  }, [queryClient]);

  return null;
}
