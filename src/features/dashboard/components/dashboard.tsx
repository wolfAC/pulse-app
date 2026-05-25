import { GoalsProgress } from "@/features/dashboard/components/goals-progress";
import { HealthSummary } from "@/features/dashboard/components/health-summary";
import { ProductivityScoreCard } from "@/features/dashboard/components/productivity-score-card";
import { WeeklyActivityChart } from "@/features/dashboard/components/weekly-activity-chart";
import { PageHeader } from "@/components/ui/page-header";
import { useAppContext } from "@/contexts/app-context";
import { FinanceScoreCard } from "./finance-score-card";
import { SpendingTrendChart } from "./spending-trend-chart";

export function Dashboard() {
  const { currentEmail } = useAppContext();

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Page Header - stays fixed */}
      <PageHeader
        title="Dashboard"
        description="Track your productivity, health, and goals all in one place."
      />

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 pt-4">
          {/* Productivity Score - Takes 1 column */}
          <ProductivityScoreCard currentEmail={currentEmail} />

          {/* Goals Progress - Takes 1 column on md, 2 on lg */}
          <div className="md:col-span-1 lg:col-span-2">
            <GoalsProgress currentEmail={currentEmail} />
          </div>

          {/* Health Summary - Takes 1 column */}
          <HealthSummary currentEmail={currentEmail} />

          {/* Weekly Activity Chart - Takes full width on mobile, 2 columns on lg */}
          <WeeklyActivityChart currentEmail={currentEmail} />

          <FinanceScoreCard currentEmail={currentEmail} />
          <SpendingTrendChart currentEmail={currentEmail} />

          {/* Recent Activity Feed - Takes 1 column */}
          {/* <RecentActivityFeed /> */}
        </div>
      </div>
    </div>
  );
}
