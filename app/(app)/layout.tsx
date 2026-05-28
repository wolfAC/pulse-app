"use client";

import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { TopNavbar } from "@/features/dashboard/components/top-navbar";
import { BottomNav } from "@/features/navigation/components/bottom-nav";
import { GlobalSearch } from "@/features/search/components/global-search";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setLoading } from "@/store/slices/app";
import { RootState } from "@/store/index";
import { useState } from "react";
import { AppContext } from "@/contexts/app-context";
import { useIsMobile } from "@/hooks/use-mobile";
import { reminderWorkerManager } from "@/lib/notifications/reminder-worker-manager";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const isMobile = useIsMobile();
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );
  const isLoading = useSelector((state: RootState) => state.app.loading);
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
    <AppContext.Provider
      value={{
        isMobile: isMobile ?? false,
        currentEmail: currentEmail ?? "",
        isLoading: isLoading ?? false,
      }}
    >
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
              <TopNavbar onSearchOpen={() => setSearchOpen(true)} />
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
    </AppContext.Provider>
  );
}
