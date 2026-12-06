"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useDesktopUpdates } from "@/hooks/useDesktopUpdates";
import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { TopNavbar } from "@/features/dashboard/components/top-navbar";
import { BottomNav } from "@/features/navigation/components/bottom-nav";
import { PremiumPopupManager } from "@/features/premium/components/premium-popup-manager";
import { GlobalSearch } from "@/features/search/components/global-search";
import { Toaster } from "@/components/ui/toaster";
import { reminderWorkerManager } from "@/lib/notifications/reminder-worker-manager";
import { PageTransition } from "@/components/layout/page-transition";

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
  const pathname = usePathname();
  // Add/edit dialogs are intercepted routes (/x/add, /x/edit/:id) rendered over
  // the section page. Shimmer that page so it reads as "paused behind the modal".
  const isModalRoute = /\/(add|edit)(\/|$)/.test(pathname);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [hasOpenedSearch, setHasOpenedSearch] = useState(false);
  useStalePointerEventsLockGuard();
  useDesktopUpdates();

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
  }, []);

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
    if (currentEmail) {
      reminderWorkerManager.checkReminders(currentEmail);
    }
  }, [currentEmail]);

  return (
    <>
      {/* Dialog/Drawer already dims the background via its own overlay;
          avoid a full-tree CSS filter here — blurring the entire app forces
          a repaint of the whole page every frame and was the main cause of
          choppy open/close on the global search. */}
      <div className="h-dvh">
        <SidebarProvider className="h-full">
          <AppSidebar currentEmail={currentEmail} />
          <SidebarInset className="flex flex-col h-full overflow-hidden">
            <TopNavbar
              onSearchOpen={() => {
                setSearchQuery("");
                setHasOpenedSearch(true);
                setSearchOpen(true);
              }}
              currentEmail={currentEmail}
              searchOpen={searchOpen}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              onSearchClose={closeSearch}
            />
            <div className="relative flex-1 overflow-hidden pb-0 md:pb-0">
              <div className="h-full w-full">
                <PageTransition>{children}</PageTransition>
              </div>
              {isModalRoute && (
                <div
                  aria-hidden="true"
                  data-cy="modal-bg-shimmer"
                  className="pointer-events-none absolute inset-0 z-10 animate-shimmer"
                />
              )}
            </div>
          </SidebarInset>
          <BottomNav />
        </SidebarProvider>
      </div>

      {hasOpenedSearch && (
        <GlobalSearch
          open={searchOpen}
          onClose={closeSearch}
          query={searchQuery}
          onQueryChange={setSearchQuery}
        />
      )}
      <PremiumPopupManager />
      <Toaster />
    </>
  );
}
