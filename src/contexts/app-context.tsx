"use client";

import { createContext, useContext } from "react";

interface AppContextValue {
  isMobile: boolean;
  currentEmail: string;
  isLoading: boolean;
}

export const AppContext = createContext<AppContextValue>({
  isMobile: false,
  currentEmail: "",
  isLoading: false,
});

export const useAppContext = () => useContext(AppContext);
