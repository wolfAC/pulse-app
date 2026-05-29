"use client";

import React from "react";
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
