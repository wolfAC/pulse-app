"use client";

import React, { useEffect } from "react";
import { useAppContext } from "@/contexts/app-context";
import { analyticsWorkerManager } from "@/lib/analytics/analytics-worker-manager";

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const { currentEmail } = useAppContext();

  useEffect(() => {
    if (currentEmail) {
      analyticsWorkerManager.init();
      analyticsWorkerManager.startSessions(currentEmail);
    }
  }, [currentEmail]);

  return <>{children}</>;
}
