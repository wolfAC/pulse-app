"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

import { PlateScreen } from "@/components/layout/plate-screen";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import { InsightsDashboardSection, InsightsNote } from "@/features/insights/components/InsightsDashboardSection";
import { useFinanceLead } from "@/features/navigation/hooks/use-area-leads";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useUser } from "@/lib/auth/useUsers";
import { FinanceScoreCard } from "./finance-score-card";
import { GoalsProgress } from "./goals-progress";
import { HabitsToday } from "./habits-today";
import { HealthSummary } from "./health-summary";
import { LearningSnapshot } from "./LearningSnapshot";
import { ProductivityScoreCard } from "./productivity-score-card";
import { TodoToday } from "./todo-today";
import { WeeklyActivityChart } from "./weekly-activity-chart";

const SpendingTrendChart = dynamic(() => import("./spending-trend-chart").then((mod) => mod.SpendingTrendChart), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});

function greeting(name: string | undefined) {
  const now = new Date();
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const first = name?.trim().split(/\s+/)[0];
  return {
    title: first ? `Good ${part}, ${first}` : `Good ${part}`,
    sub: `${now.toLocaleDateString("en-GB", { weekday: "long" })}, ${now.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`,
  };
}

export function Dashboard() {
  const router = useRouter();
  const { user } = useUser(useCurrentEmail());
  const lead = useFinanceLead();

  return (
    <PlateScreen
      hello={greeting(user?.name)}
      lead={lead}
      heading="Still to do today"
      add={{ label: "Add", onClick: () => router.push("/finance/transaction/add"), dataCy: "home" }}
      single
    >
      {/* Two columns on desktop; on phones the columns dissolve and `order` sets the reading order. */}
      <div className="flex flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-11">
        <div className="contents min-w-0 lg:block">
          <div className="order-1"><TodoToday /></div>
          <div className="order-5"><SpendingTrendChart /></div>
          <div className="order-6"><WeeklyActivityChart /></div>
          <div className="order-7"><HealthSummary /></div>
        </div>
        <div className="contents min-w-0 lg:block">
          <div className="order-2 pt-4 empty:hidden lg:pt-3.5"><SectionErrorBoundary><InsightsNote /></SectionErrorBoundary></div>
          <div className="order-3 pt-2">
            <ProductivityScoreCard />
            <FinanceScoreCard />
            <HabitsToday />
          </div>
          <div className="order-4"><GoalsProgress /></div>
          <div className="order-8"><LearningSnapshot /></div>
        </div>
      </div>
      <SectionErrorBoundary>
        <InsightsDashboardSection />
      </SectionErrorBoundary>
    </PlateScreen>
  );
}
