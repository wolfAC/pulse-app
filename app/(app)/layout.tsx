"use client";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useAppContext } from "@/contexts/app-context";
import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { TopNavbar } from "@/features/dashboard/components/top-navbar";
import { BottomNav } from "@/features/navigation/components/bottom-nav";
import { PremiumPopupManager } from "@/features/premium/components/premium-popup-manager";
import { GlobalSearch } from "@/features/search/components/global-search";
import { reminderWorkerManager } from "@/lib/notifications/reminder-worker-manager";
import { AuthProvider } from "@/providers/AuthProvider";
import { setLoading } from "@/store/slices/app";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const { currentEmail } = useAppContext();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    dispatch(setLoading(false));
    reminderWorkerManager.init();
  }, [dispatch]);

  useEffect(() => {
    if (currentEmail) {
      reminderWorkerManager.checkReminders(currentEmail);
    }
  }, [currentEmail]);

  return (
    <AuthProvider>
      <>
        <div
          className="h-screen transition-[filter] duration-200"
          style={
            searchOpen ? { filter: "blur(6px) brightness(0.5)" } : undefined
          }
        >
          <SidebarProvider className="h-full">
            <AppSidebar currentEmail={currentEmail} />
            <SidebarInset className="flex flex-col h-full overflow-hidden">
              <TopNavbar
                onSearchOpen={() => setSearchOpen(true)}
                currentEmail={currentEmail}
              />
              <main className="flex-1 overflow-hidden pb-20 md:pb-0">
                <div className="h-full container mx-auto p-4 lg:p-6">
                  {children}
                </div>
              </main>
            </SidebarInset>
            <BottomNav />
          </SidebarProvider>
        </div>

        <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      </>
      <PremiumPopupManager />
    </AuthProvider>
  );
}
