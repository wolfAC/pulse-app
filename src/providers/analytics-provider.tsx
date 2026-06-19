"use client";

import React, { useEffect } from "react";
import { useAppContext } from "@/contexts/app-context";
import { analyticsWorkerManager } from "@/lib/analytics/analytics-worker-manager";

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const { currentEmail } = useAppContext();

  useEffect(() => {
    if (!currentEmail) return;
    analyticsWorkerManager.init();
    analyticsWorkerManager.startSessions(currentEmail);
    return () => analyticsWorkerManager.terminate();
  }, [currentEmail]);

  return <>{children}</>;
}
