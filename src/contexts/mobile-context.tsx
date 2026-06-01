"use client";

import React, { createContext, useContext } from "react";
import { useIsMobile } from "@/hooks/use-mobile";

interface MobileContextValue {
  isMobile: boolean;
}

export const MobileContext = createContext<MobileContextValue>({
  isMobile: false,
});

export function MobileProvider({ children }: { children: React.ReactNode }) {
  const isMobile = useIsMobile();

  return (
    <MobileContext.Provider value={{ isMobile: isMobile ?? false }}>
      {children}
    </MobileContext.Provider>
  );
}

export const useMobileContext = () => useContext(MobileContext);
