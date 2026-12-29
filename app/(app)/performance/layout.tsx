import type { ReactNode } from "react";
import { AreaRoutes } from "@/components/layout/area-routes";
import { PerformanceTracker } from "@/features/performance/components/performance-tracker";

export default function PerformanceLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <AreaRoutes screen={<PerformanceTracker />} modal={modal}>
      {children}
    </AreaRoutes>
  );
}
