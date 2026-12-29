import type { ReactNode } from "react";
import { AreaRoutes } from "@/components/layout/area-routes";
import { GoalsTracker } from "@/features/goals/components/goals-tracker";

export default function GoalsLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <AreaRoutes screen={<GoalsTracker />} modal={modal}>
      {children}
    </AreaRoutes>
  );
}
