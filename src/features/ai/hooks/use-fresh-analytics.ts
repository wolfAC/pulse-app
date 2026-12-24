import Dexie, { type ObservabilitySet } from "dexie";
import { useEffect } from "react";

import { analyticsWorkerManager } from "@/lib/analytics/analytics-worker-manager";

/** Tables that are outputs (or unrelated to the numbers): writing them must not trigger another refresh. */
const IGNORED_TABLES = new Set(["analyticsCache", "aiInsightsCache", "aiMemory", "notifications", "users", "prefs"]);
const DEBOUNCE_MS = 1500;

function tableOf(part: string): string | null {
  const match = /^idb:\/\/[^/]+\/([^/]+)/.exec(part);
  return match ? match[1] : null;
}

/**
 * The assistant answers from the saved analytics summary, which is otherwise only rebuilt at sign-in
 * or when a stats page opens. After a Drive restore or a new transaction it would still hold the old
 * (even empty) numbers, so the assistant said "no finance numbers yet". This rebuilds it when the
 * assistant opens and, after a short pause, whenever the person's data changes while it is open.
 */
export function useFreshAnalytics(email: string | null | undefined): void {
  useEffect(() => {
    if (!email) return;
    const refresh = () =>
      analyticsWorkerManager
        .refreshStats(email)
        .catch((e) => console.error("[Assistant] Analytics refresh failed:", e));
    void refresh();

    let timer: ReturnType<typeof setTimeout> | undefined;
    const onMutated = (parts: ObservabilitySet) => {
      const relevant = Object.keys(parts).some((part) => {
        const table = tableOf(part);
        return !!table && !IGNORED_TABLES.has(table);
      });
      if (!relevant) return;
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), DEBOUNCE_MS);
    };
    Dexie.on("storagemutated", onMutated);
    return () => {
      clearTimeout(timer);
      Dexie.on("storagemutated").unsubscribe(onMutated);
    };
  }, [email]);
}
