import { AskAiLink } from "@/features/ai/components/ask-ai-link";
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
import { HabitStreakSummary } from "./habit-streak-summary";
import { DashboardKpiStrip } from "./dashboard-kpi-strip";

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
        action={
          <AskAiLink
            domain="finance"
            question="What stands out in my finances this month?"
            label="Assistant"
            className="mt-2 text-sm"
          />
        }
      />

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-y-auto no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 pt-4">
          {/* KPI strip — full width */}
          <div className="md:col-span-2 lg:col-span-3">
            <DashboardKpiStrip currentEmail={currentEmail} />
          </div>

          {/* Goals — 2 cols on lg */}
          <div className="md:col-span-1 lg:col-span-2">
            <GoalsProgress currentEmail={currentEmail} />
          </div>

          {/* Productivity + Finance stacked in 1 col */}
          <div className="flex flex-col gap-4">
            <ProductivityScoreCard currentEmail={currentEmail} />
            <FinanceScoreCard currentEmail={currentEmail} />
          </div>

          {/* Health, Learning, Habits — each 1 col */}
          <HealthSummary currentEmail={currentEmail} />
          <LearningSnapshot />
          <HabitStreakSummary />

          {/* Weekly Activity — 2 cols on lg */}
          <div className="md:col-span-1 lg:col-span-2">
            <WeeklyActivityChart currentEmail={currentEmail} />
          </div>

          {/* Spending Trend — 1 col */}
          <SpendingTrendChart currentEmail={currentEmail} />
        </div>

        <SectionErrorBoundary>
          <InsightsDashboardSection />
        </SectionErrorBoundary>
      </div>
    </div>
  );
}
