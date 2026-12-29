import type { ReactNode } from "react";
import { AreaRoutes } from "@/components/layout/area-routes";
import { FinanceTracker } from "@/features/finance/components/finance-tracker";

export default function FinanceLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <AreaRoutes screen={<FinanceTracker />} modal={modal}>
      {children}
    </AreaRoutes>
  );
}
