"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "@/hooks/use-toast";
import { isTauriRuntime } from "@/lib/desktop/tauri-bridge";

const EXIT_WINDOW_MS = 2000;

/**
 * Native-style Back for the Android app (Tauri). Bottom-nav tabs replace each
 * other, so Back never walks through tab hops. Order of intent:
 *   1. an add/edit modal (or any open dialog/sheet) is open -> close it
 *   2. on another tab -> go to the Dashboard (the start destination)
 *   3. on the Dashboard -> "Swipe again to close"; a second Back within 2s exits
 * No-op outside the Android Tauri shell.
 */
export function useAndroidBack() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const lastBackAt = useRef(0);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!isTauriRuntime() || !/Android/i.test(navigator.userAgent)) return;

    let unregister: (() => Promise<void>) | undefined;
    let cancelled = false;

    (async () => {
      const { onBackButtonPress, exit } = await import("@tauri-apps/api/app");
      const listener = await onBackButtonPress(() => {
        const path = pathnameRef.current;
        // A question, or a pop-up without an address: close it as Escape does.
        const routed = /\/(add|edit|post|pay|link|origin|schedule|split|import)(\/|$)/.test(path) || /[?&](pop|picker|upgrade)=/.test(window.location.search);
        const popUp = document.querySelector('[role="alertdialog"][data-state="open"]') ?? (routed ? null : document.querySelector('[role="dialog"][data-state="open"]'));
        if (popUp) {
          popUp.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
          return;
        }
        if (routed) {
          window.history.back();
          return;
        }
        if (path !== "/") {
          router.replace("/");
          return;
        }
        const now = Date.now();
        if (now - lastBackAt.current < EXIT_WINDOW_MS) {
          void exit(0);
          return;
        }
        lastBackAt.current = now;
        toast({ title: "Swipe again to close", duration: EXIT_WINDOW_MS });
      });
      if (cancelled) void listener.unregister();
      else unregister = () => listener.unregister();
    })();

    return () => {
      cancelled = true;
      void unregister?.();
    };
  }, [router]);
}
