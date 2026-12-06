"use client";

import { Flame, Target, Wallet, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalytics } from "@/hooks/useAnalytics";
import { cn } from "@/lib/utils";

interface DashboardKpiStripProps {
  currentEmail: string;
}

function KpiPill({
  label,
  value,
  sub,
  subPositive,
  icon: Icon,
  iconColor,
}: {
  label: string;
  value: string;
  sub: string;
  subPositive: boolean;
  icon: React.ElementType;
  iconColor: string;
}) {
  return (
    <div data-glass className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-surface">
      <div className="icon-tile size-9 rounded-xl">
        <Icon className={cn("size-4", iconColor)} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <p className="text-xl font-semibold tracking-tight mt-0.5 tabular-nums">{value}</p>
        <p className={cn("text-xs mt-0.5", subPositive ? "text-success" : "text-destructive")}>
          {sub}
        </p>
      </div>
    </div>
  );
}

export function DashboardKpiStrip({ currentEmail }: DashboardKpiStripProps) {
  const { result } = useAnalytics(currentEmail);

  if (!result) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[76px] rounded-2xl" />
        ))}
      </div>
    );
  }

  const { performance, finance, habits, goals } = result;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <KpiPill
        label="Productivity"
        value={performance ? String(performance.latestScore) : "—"}
        sub={
          performance
            ? `${performance.trend >= 0 ? "+" : ""}${performance.trend}% vs last week`
            : "No data yet"
        }
        subPositive={(performance?.trend ?? 0) >= 0}
        icon={Zap}
        iconColor="text-primary-emphasis"
      />
      <KpiPill
        label="Savings Rate"
        value={finance ? `${finance.currentMonth.savingsRate}%` : "—"}
        sub={
          finance
            ? `${finance.trend.savingsRateDelta >= 0 ? "+" : ""}${finance.trend.savingsRateDelta}pp vs last month`
            : "No data yet"
        }
        subPositive={(finance?.trend.savingsRateDelta ?? 0) >= 0}
        icon={Wallet}
        iconColor="text-chart-2"
      />
      <KpiPill
        label="Habits Today"
        value={habits ? `${habits.completedToday}/${habits.totalActive}` : "—"}
        sub={
          habits && habits.totalActive > 0
            ? `${Math.round((habits.completedToday / habits.totalActive) * 100)}% complete`
            : "No active habits"
        }
        subPositive={
          habits && habits.totalActive > 0
            ? habits.completedToday / habits.totalActive >= 0.7
            : true
        }
        icon={Flame}
        iconColor="text-chart-3"
      />
      <KpiPill
        label="Goals"
        value={goals ? `${goals.completed}/${goals.total}` : "—"}
        sub={
          goals
            ? goals.overdue > 0
              ? `${goals.overdue} behind schedule`
              : `${goals.inProgress} in progress`
            : "No data yet"
        }
        subPositive={goals ? goals.overdue === 0 : true}
        icon={Target}
        iconColor="text-info"
      />
    </div>
  );
}
