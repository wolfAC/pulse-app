"use client";

import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { TopNavbar } from "@/features/dashboard/components/top-navbar";
import { BottomNav } from "@/features/navigation/components/bottom-nav";
import { PremiumPopupManager } from "@/features/premium/components/premium-popup-manager";
import { GlobalSearch } from "@/features/search/components/global-search";
import { Toaster } from "@/components/ui/toaster";
import { reminderWorkerManager } from "@/lib/notifications/reminder-worker-manager";
import { setLoading } from "@/store/slices/app";
import { PageTransition } from "@/components/layout/page-transition";

export function AppLayoutClient({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const currentEmail = useCurrentEmail();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    dispatch(setLoading(false));
    reminderWorkerManager.init();

    if (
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
  }, [dispatch]);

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
      <div className="h-screen">
        <SidebarProvider className="h-full">
          <AppSidebar currentEmail={currentEmail} />
          <SidebarInset className="flex flex-col h-full overflow-hidden">
            <TopNavbar
              onSearchOpen={() => setSearchOpen(true)}
              currentEmail={currentEmail}
            />
            <main className="flex-1 overflow-hidden pb-0 md:pb-0">
              <div className="h-full w-full">
                <PageTransition>{children}</PageTransition>
              </div>
            </main>
          </SidebarInset>
          <BottomNav />
        </SidebarProvider>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <PremiumPopupManager />
      <Toaster />
    </>
  );
}
