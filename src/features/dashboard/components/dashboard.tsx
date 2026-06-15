import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { GoalsProgress } from "@/features/dashboard/components/goals-progress";
import { HealthSummary } from "@/features/dashboard/components/health-summary";
import { ProductivityScoreCard } from "@/features/dashboard/components/productivity-score-card";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useMobileContext } from "@/src/contexts/mobile-context";
import { InsightsDashboardSection } from "@/features/insights/components/InsightsDashboardSection";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import dynamic from "next/dynamic";
import { FinanceScoreCard } from "./finance-score-card";
import { LearningSnapshot } from "./LearningSnapshot";

const WeeklyActivityChart = dynamic(
  () =>
    import("./weekly-activity-chart").then((mod) => mod.WeeklyActivityChart),
  {
    ssr: false,
    loading: () => <Skeleton className="h-75 w-full rounded-xl" />,
  },
);

const SpendingTrendChart = dynamic(
  () => import("./spending-trend-chart").then((mod) => mod.SpendingTrendChart),
  {
    ssr: false,
    loading: () => <Skeleton className="h-75 w-full rounded-xl" />,
  },
);

export function Dashboard() {
  const currentEmail = useCurrentEmail();
  const { isMobile } = useMobileContext();

  return (
    <div className="flex flex-col px-4 pt-4 lg:px-6 lg:pt-6 h-full overflow-hidden">
      {/* Page Header - stays fixed */}
      <PageHeader
        title="Dashboard"
        description="Track your productivity, health, and goals all in one place."
      />

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-y-auto no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 pt-4">
          {/* Productivity Score - Takes 1 column */}
          <ProductivityScoreCard currentEmail={currentEmail} />

          {/* Goals Progress - Takes 1 column on md, 2 on lg */}
          <div className="md:col-span-1 lg:col-span-2">
            <GoalsProgress currentEmail={currentEmail} />
          </div>

          {/* Learning Snapshot - Takes 1 column */}
          <LearningSnapshot />

          {/* Health Summary - Takes 1 column */}
          <HealthSummary currentEmail={currentEmail} />

          {/* Weekly Activity Chart - Takes full width on mobile, 2 columns on lg */}
          <WeeklyActivityChart currentEmail={currentEmail} />

          <FinanceScoreCard currentEmail={currentEmail} />
          <SpendingTrendChart currentEmail={currentEmail} />
        </div>

        <SectionErrorBoundary>
          <InsightsDashboardSection />
        </SectionErrorBoundary>
      </div>
    </div>
  );
}
