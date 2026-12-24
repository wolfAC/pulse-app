import { useEffect } from "react";

import { useCurrentEmail } from "@/hooks/use-auth-email";
import { syncEventReminders } from "@/lib/notifications/native-scheduler";

import { useEvents } from "./queries";

/**
 * Keeps the OS-level reminder schedule in step with the events. Events are a query, so this runs after
 * every create, edit, delete and sync restore, and once at startup. A no-op outside the Tauri app.
 */
export function useEventReminderSync(): void {
  const email = useCurrentEmail();
  const { events, isLoading } = useEvents({ userEmail: email });

  useEffect(() => {
    if (isLoading) return;
    syncEventReminders(events).catch((e) => console.error("[Reminders] Native schedule failed:", e));
  }, [events, isLoading]);
}
