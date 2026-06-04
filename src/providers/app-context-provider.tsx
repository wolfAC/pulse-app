"use client";

import React, { useEffect } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/store/index";
import { AppContext } from "@/contexts/app-context";
import { useIsMobile } from "@/hooks/use-mobile";

export function AppContextProvider({ children }: { children: React.ReactNode }) {
  const isMobile = useIsMobile();
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );
  const isLoading = useSelector((state: RootState) => state.app.loading);

  useEffect(() => {
    const handleContextMenu = (e: Event) => {
      e.preventDefault();
    };
    document.addEventListener("contextmenu", handleContextMenu);
    return () => document.removeEventListener("contextmenu", handleContextMenu);
  }, []);

  return (
    <AppContext.Provider
      value={{
        isMobile: isMobile ?? false,
        currentEmail: currentEmail ?? "",
        isLoading: isLoading ?? false,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
