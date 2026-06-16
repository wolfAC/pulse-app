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
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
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
      <div
        className="h-screen transition-[filter] duration-200"
        style={searchOpen ? { filter: "blur(6px) brightness(0.5)" } : undefined}
      >
        <SidebarProvider className="h-full">
          <AppSidebar currentEmail={currentEmail} />
          <SidebarInset className="flex flex-col h-full overflow-hidden">
            <TopNavbar
              onSearchOpen={() => setSearchOpen(true)}
              currentEmail={currentEmail}
            />
            <main className="flex-1 overflow-hidden pb-0 md:pb-0">
              <div className="h-full container mx-auto">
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
      <SonnerToaster />
    </>
  );
}
