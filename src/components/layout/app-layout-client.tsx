"use client";

import { AssistantSessionRunner } from "@/features/ai/session/assistant-session-runner";
import { useCallback, useEffect } from "react";
import { usePathname } from "next/navigation";
import { usePopOpen } from "@/hooks/use-pop";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { AppUpdateHost } from "@/features/app-update/components/app-update-host";
import { useAndroidBack } from "@/hooks/useAndroidBack";
import "@/hooks/use-close-route"; // notes the entry the app was opened on
import { useKeyboardOpen } from "@/hooks/use-keyboard-open";
import { AppShell } from "@/features/navigation/components/app-shell";
import { PremiumPopupManager } from "@/features/premium/components/premium-popup-manager";
import { GlobalSearch } from "@/features/search/components/global-search";
import { Toaster } from "@/components/ui/toaster";
import { useEventReminderSync } from "@/features/events/hooks/use-reminder-sync";
import { isTauriRuntime } from "@/lib/desktop/tauri-bridge";
import { reminderWorkerManager } from "@/lib/notifications/reminder-worker-manager";

// Several add/edit dialogs close by calling onOpenChange(false) directly
// (rather than through ResponsiveDialog's own delayed-close handler), which
// can outrace Radix's dialog-close cleanup when the whole page unmounts via
// router.back()/router.push() right after. That leaves a stale
// `body { pointer-events: none }` behind — freezing every click in the app
// until reload. Rather than re-time every dialog's close (which risks
// racing with a *subsequent* fast navigation instead — a worse bug), just
// self-heal after every route change: if no dialog is actually open but the
// lock is still set, clear it.
function useStalePointerEventsLockGuard() {
  const pathname = usePathname();
  useEffect(() => {
    const hasOpenDialog = document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
    );
    if (!hasOpenDialog && document.body.style.pointerEvents === "none") {
      document.body.style.pointerEvents = "";
    }
  }, [pathname]);
}

export function AppLayoutClient({ children }: { children: React.ReactNode }) {
  const currentEmail = useCurrentEmail();
  const [searchOpen, setSearchOpen] = usePopOpen("search");
  useStalePointerEventsLockGuard();
  useAndroidBack();
  useKeyboardOpen();
  useEventReminderSync();

  const openSearch = useCallback(() => setSearchOpen(true), [setSearchOpen]);
  const closeSearch = useCallback(() => setSearchOpen(false), [setSearchOpen]);

  useEffect(() => {
    reminderWorkerManager.init();

    // No service worker in the Tauri build: it is unsupported on tauri:// origins
    // and the app is already served from local assets.
    if (
      process.env.NEXT_PUBLIC_TARGET !== "tauri" &&
      "serviceWorker" in navigator &&
      window.location.hostname !== "localhost"
    ) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((reg) => console.warn("SW registered:", reg))
          .catch((err) => console.error("SW registration failed:", err));
      });
    }
  }, []);

  useEffect(() => {
    if (!currentEmail) return;
    const check = () => reminderWorkerManager.checkReminders(currentEmail);
    check();

    // Reminders come due while the app stays open, so look again every minute and whenever the
    // window comes back to the front (a hidden window's timers can be throttled).
    const timer = window.setInterval(check, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);

    // The tray scheduler (Rust) just showed an OS notification: record it in the notification center now.
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    if (isTauriRuntime()) {
      import("@tauri-apps/api/event")
        .then(({ listen }) => listen("reminder-fired", check))
        .then((off) => (cancelled ? off() : (unlisten = off)))
        .catch(() => {});
    }

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      cancelled = true;
      unlisten?.();
    };
  }, [currentEmail]);

  return (
    <>
      <AppShell onSearch={openSearch}>
        {children}
      </AppShell>

      {searchOpen && <GlobalSearch onClose={closeSearch} />}
      <PremiumPopupManager />
      <Toaster />
      <AppUpdateHost />
      <AssistantSessionRunner />
    </>
  );
}
