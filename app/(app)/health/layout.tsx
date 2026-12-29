import type { ReactNode } from "react";
import { AreaRoutes } from "@/components/layout/area-routes";
import { HealthTracker } from "@/features/health/components/health-tracker";

export default function HealthLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <AreaRoutes screen={<HealthTracker />} modal={modal}>
      {children}
    </AreaRoutes>
  );
}
