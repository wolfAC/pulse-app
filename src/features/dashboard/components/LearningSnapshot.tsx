"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, BookOpen, Clock, BrainCircuit } from "lucide-react";
import { useLearningStats } from "@/features/learning/hooks/useLearningStats";
import { EmptyState } from "@/components/ui/empty-state";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { cn } from "@/lib/utils";

export function LearningSnapshot() {
  const currentEmail = useCurrentEmail();
  const { stats, isLoading } = useLearningStats(currentEmail);

  if (isLoading) return <Card className="h-full"><div className="p-6 text-sm text-muted-foreground">Loading...</div></Card>;

  const isEmpty =
    !stats ||
    (stats.courses.activeCount === 0 &&
      stats.courses.completedCount === 0 &&
      stats.books.readingNow === 0 &&
      stats.leetcode.totalSolved === 0);

  if (isEmpty) {
    return (
      <Card className="h-full">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">
            Learning Snapshot
          </CardTitle>
          <div className="icon-tile size-9 rounded-xl">
            <GraduationCap className="size-5 text-chart-4" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <EmptyState
            icon={GraduationCap}
            bordered={false}
            title="No learning activity"
            description="Add courses or books to track your growth."
            className="py-4 h-82"
          />
        </CardContent>
      </Card>
    );
  }

  const metrics = [
    {
      label: "In Progress",
      value: stats.courses.activeCount,
      icon: BrainCircuit,
      color: "text-chart-1",
    },
    {
      label: "Completed",
      value: stats.courses.completedCount,
      icon: GraduationCap,
      color: "text-chart-4",
    },
    {
      label: "Books YTD",
      value: stats.books.yearToDateCount,
      icon: BookOpen,
      color: "text-chart-2",
    },
    {
      label: "Hours",
      value: stats.totalHoursCalculated,
      icon: Clock,
      color: "text-chart-3",
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">
          Learning Snapshot
        </CardTitle>
        <div className="icon-tile size-9 rounded-xl">
          <GraduationCap className="size-5 text-chart-4" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4 pt-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="flex items-center gap-3 p-2.5 rounded-xl bg-foreground/[0.04]"
          >
            <div className={cn("icon-tile size-7 rounded-lg", m.color)}>
              <m.icon className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground font-medium">{m.label}</p>
              <p className="text-sm font-semibold tabular-nums">{m.value}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
