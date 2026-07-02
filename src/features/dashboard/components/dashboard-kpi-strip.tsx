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
  iconBg,
  iconColor,
}: {
  label: string;
  value: string;
  sub: string;
  subPositive: boolean;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className={cn("flex size-9 items-center justify-center rounded-lg shrink-0", iconBg)}>
        <Icon className={cn("size-4", iconColor)} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="text-xl font-bold tracking-tight mt-0.5 tabular-nums">{value}</p>
        <p className={cn("text-[10px] mt-0.5", subPositive ? "text-emerald-500" : "text-destructive")}>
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
          <Skeleton key={i} className="h-[76px] rounded-xl" />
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
        iconBg="bg-primary/10"
        iconColor="text-primary"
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
        iconBg="bg-emerald-500/10"
        iconColor="text-emerald-600"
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
        iconBg="bg-orange-500/10"
        iconColor="text-orange-500"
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
        iconBg="bg-sky-500/10"
        iconColor="text-sky-500"
      />
    </div>
  );
}
