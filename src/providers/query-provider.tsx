"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useEffect, useState } from "react";

import { makeQueryClient } from "@/lib/query/client";
import { DexieInvalidationBridge } from "@/lib/query/dexie-bridge";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => makeQueryClient());
  const [showDevtools, setShowDevtools] = useState(false);

  useEffect(() => {
    // Keep the devtools toggle out of E2E runs, where it collides with button selectors.
    setShowDevtools(process.env.NODE_ENV === "development" && !("Cypress" in window));
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <DexieInvalidationBridge />
      {children}
      {showDevtools && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
