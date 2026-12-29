import { useEffect, useSyncExternalStore } from "react";

import type { AssistantSession } from "./use-assistant-session";

/**
 * Hands the running assistant from the app's frame to its screen. Not a place for data: that stays in react-query and Dexie.
 * What passes through here is alive (a loaded model, an answer being written) and cannot be read from anywhere else.
 */
let session: AssistantSession | null = null;
let wanted = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function publishSession(next: AssistantSession | null): void {
  session = next;
  tell();
}

/** True once the assistant has been opened: until then none of its code is loaded. */
export const useSessionWanted = (): boolean => useSyncExternalStore(subscribe, () => wanted, () => false);

/** The running assistant, started by the first screen that asks. Null for the moment it takes to load. */
export function useRunningSession(): AssistantSession | null {
  useEffect(() => {
    if (wanted) return;
    wanted = true;
    tell();
  }, []);
  return useSyncExternalStore(subscribe, () => session, () => null);
}
