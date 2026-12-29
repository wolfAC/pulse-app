import type { ReactNode } from "react";
import { AreaRoutes } from "@/components/layout/area-routes";
import { LearningTracker } from "@/features/learning/components/learning-tracker";

export default function LearningLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <AreaRoutes screen={<LearningTracker />} modal={modal}>
      {children}
    </AreaRoutes>
  );
}
