import type { ReactNode } from "react";
import { AreaRoutes } from "@/components/layout/area-routes";
import { HabitsTracker } from "@/features/habits/components/habits-tracker";

export default function HabitsLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <AreaRoutes screen={<HabitsTracker />} modal={modal}>
      {children}
    </AreaRoutes>
  );
}
