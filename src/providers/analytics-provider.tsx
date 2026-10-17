"use client";

import React, { useEffect } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { analyticsWorkerManager } from "@/lib/analytics/analytics-worker-manager";

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const currentEmail = useCurrentEmail();

  useEffect(() => {
    if (!currentEmail) return;
    analyticsWorkerManager.init();
    analyticsWorkerManager.startSessions(currentEmail);
    return () => analyticsWorkerManager.terminate();
  }, [currentEmail]);

  return <>{children}</>;
}
