"use client";

import { capitalizeFirst } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useGoals } from "@/features/goals/hooks/queries";
import { CheckCircle2, Target } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { GoalsProgressProps } from "../types";
import { usePrefs } from "@/lib/prefs/usePrefs";

const statusColors = {
  "on-track": "bg-success/12 text-success",
  "in-progress": "bg-primary/12 text-primary-emphasis",
  behind: "bg-destructive/12 text-destructive",
};

const statusLabels = {
  "on-track": "On Track",
  "in-progress": "In Progress",
  behind: "Behind",
};

export function GoalsProgress({ currentEmail }: GoalsProgressProps) {
  const { goals: allGoals, isLoading } = useGoals({ userEmail: currentEmail });
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const goals =
    activeContext === "all"
      ? allGoals
      : allGoals.filter((g) => (g.context ?? "personal") === activeContext);

  if (isLoading) return <Card data-cy="goals-progress-card" className="h-full"><div className="p-6 text-sm text-muted-foreground">Loading...</div></Card>;

  const done = goals.filter((g) => g.status === "completed").length;
  const inProgress = goals.filter(
    (g) => g.status === "active" && g.progress > 0 && g.progress < 100,
  ).length;
  const notStarted = goals.filter(
    (g) => g.status === "active" && g.progress === 0,
  ).length;
  const abandoned = goals.filter((g) => g.status === "abandoned").length;

  return (
    <Card
      data-cy="goals-progress-card"
      className="h-full"
    >
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">
          Goals Progress
        </CardTitle>
        <div className="icon-tile size-9 rounded-xl">
          <Target className="size-5 text-info" aria-hidden="true" />
        </div>
      </CardHeader>

      {goals.length > 0 && (
        <div className="grid grid-cols-4 gap-px bg-border border-y border-border mx-0">
          {[
            { label: "Done", value: done, color: "text-success" },
            { label: "In Progress", value: inProgress, color: "text-primary-emphasis" },
            { label: "Not Started", value: notStarted, color: "text-muted-foreground" },
            { label: "Abandoned", value: abandoned, color: "text-destructive" },
          ].map((s) => (
            <div key={s.label} className="bg-card px-3 py-2 text-center">
              <p className={`text-lg font-semibold tracking-tight tabular-nums ${s.color}`}>
                {s.value}
              </p>
              <p className="text-xs font-medium text-muted-foreground mt-0.5">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      )}

      <CardContent className="space-y-6 pt-4">
        {goals.length === 0 ? (
          <EmptyState
            icon={Target}
            bordered={false}
            title="No goals yet"
            description="Create a goal to start tracking your progress and achieving milestones."
            className="py-4 h-82"
          />
        ) : (
          goals.map((goal) => (
            <div key={goal.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  {goal.progress === 100 ? (
                    <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <div className="size-2 shrink-0 rounded-full bg-muted-foreground/40" />
                  )}
                  <span className="text-sm font-medium truncate">{capitalizeFirst(goal.title)}</span>
                </div>
                <Badge
                  variant="secondary"
                  className={statusColors[goal.status as keyof typeof statusColors]}
                >
                  {statusLabels[goal.status as keyof typeof statusLabels]}
                </Badge>
              </div>
              <Progress value={goal.progress} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="tabular-nums">{goal.progress}% complete</span>
                <span>Due {goal.dueDate}</span>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
