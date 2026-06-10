"use client";
import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, BookOpen, Award, BrainCircuit } from "lucide-react";
import { useLearningStats } from "@/features/learning/hooks/useLearningStats";
import { LearningStats } from "@/features/learning/types";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export function LearningSnapshot() {
  const { items, fetchStats } = useLearningStats();
  const [stats, setStats] = React.useState<LearningStats | null>(null);

  React.useEffect(() => {
    fetchStats().then(setStats);
  }, [items, fetchStats]);

  if (!items || items.length === 0) {
    return (
      <Card className="h-full">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Learning Snapshot
          </CardTitle>
          <div className="flex size-9 items-center justify-center rounded-lg bg-chart-4/10">
            <GraduationCap className="size-5 text-chart-4" />
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <EmptyState
            icon={GraduationCap}
            title="No learning activity"
            description="Add courses or books to track your growth."
            className="py-4 h-82"
          />
        </CardContent>
      </Card>
    );
  }

  if (!stats) return null;

  const metrics = [
    {
      label: "In Progress",
      value: stats.inProgressItems,
      icon: BrainCircuit,
      color: "text-blue-500",
    },
    {
      label: "Books Read",
      value: stats.booksRead,
      icon: BookOpen,
      color: "text-green-500",
    },
    {
      label: "Certs Passed",
      value: stats.certsPassed,
      icon: Award,
      color: "text-yellow-500",
    },
    {
      label: "Skills Active",
      value: stats.skillsActive,
      icon: GraduationCap,
      color: "text-purple-500",
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Learning Snapshot
        </CardTitle>
        <div className="flex size-9 items-center justify-center rounded-lg bg-chart-4/10">
          <GraduationCap className="size-5 text-chart-4" />
        </div>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4 pt-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="flex items-center gap-3 p-2 rounded-lg bg-muted/50"
          >
            <div className={cn("p-1.5 rounded-md bg-background", m.color)}>
              <m.icon className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground font-medium">
                {m.label}
              </p>
              <p className="text-sm font-bold">{m.value}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
