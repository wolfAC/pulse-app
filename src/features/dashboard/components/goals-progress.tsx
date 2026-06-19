"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useGoals } from "@/features/goals/hooks/useGoals";
import { CheckCircle2, Target } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { GoalsProgressProps } from "../types";

const statusColors = {
  "on-track": "bg-accent/20 text-accent",
  "in-progress": "bg-primary/20 text-primary",
  behind: "bg-destructive/20 text-destructive",
};

const statusLabels = {
  "on-track": "On Track",
  "in-progress": "In Progress",
  behind: "Behind",
};

export function GoalsProgress({ currentEmail }: GoalsProgressProps) {
  const { goals } = useGoals({ userEmail: currentEmail });

  return (
    <Card data-cy="goals-progress-card">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Goals Progress
        </CardTitle>
        <div className="flex size-9 items-center justify-center rounded-lg bg-chart-3/10">
          <Target className="size-5 text-chart-3" />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No goals yet"
            description="Create a goal to start tracking your progress and achieving milestones."
            className="py-4 h-82"
          />
        ) : (
          goals.map((goal) => (
            <div key={goal.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {goal.progress === 100 ? (
                    <CheckCircle2 className="size-4 text-accent" />
                  ) : (
                    <div className="size-2 rounded-full bg-muted-foreground/40" />
                  )}
                  <span className="text-sm font-medium">{goal.title}</span>
                </div>
                <Badge
                  variant="secondary"
                  className={
                    statusColors[goal.status as keyof typeof statusColors]
                  }
                >
                  {statusLabels[goal.status as keyof typeof statusLabels]}
                </Badge>
              </div>
              <Progress value={goal.progress} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{goal.progress}% complete</span>
                <span>Due {goal.dueDate}</span>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
