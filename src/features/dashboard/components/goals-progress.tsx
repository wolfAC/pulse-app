"use client";

import { CircleCheck, Target } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Block, Row, Stat } from "@/components/ui/plate-parts";
import { useGoals } from "@/features/goals/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { capitalizeFirst } from "@/lib/utils";

const longDate = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

export function GoalsProgress() {
  const router = useRouter();
  const { goals: allGoals, isLoading } = useGoals({ userEmail: useCurrentEmail() });
  const context = usePrefs((p) => p.activeContext).data ?? "all";
  const goals = context === "all" ? allGoals : allGoals.filter((g) => (g.context ?? "personal") === context);
  if (isLoading) return null;

  const active = goals.filter((g) => g.status === "active");
  const done = goals.filter((g) => g.status === "completed").length;
  const notStarted = active.filter((g) => g.progress === 0).length;
  const abandoned = goals.filter((g) => g.status === "abandoned").length;

  return (
    <div data-cy="goals-progress-card">
      {goals.length === 0 ? (
        <Row
          title="No goals yet"
          sub="Add a goal to start tracking your progress."
          end={<Button variant="outline" size="sm" onClick={() => router.push("/goals")}>Goals</Button>}
        />
      ) : (
        <>
          <Stat label="Goals" sub={`${done} done, ${notStarted} not started, ${abandoned} abandoned`} value={`${active.length} active`} level={done / goals.length} />
          <Block title="Goals">
            {goals.map((goal) => {
              const finished = goal.status === "completed" || goal.progress === 100;
              const late = !finished && goal.status === "active" && !!goal.dueDate && new Date(goal.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);
              const status = finished ? "Done" : goal.status === "abandoned" ? "Abandoned" : late ? "Behind" : goal.progress ? "In progress" : "Not started";
              return (
                <Row
                  key={goal.id}
                  icon={finished ? CircleCheck : Target}
                  title={capitalizeFirst(goal.title)}
                  sub={status}
                  value={`${Math.round(goal.progress)}%`}
                  valueSub={goal.dueDate ? longDate(goal.dueDate) : undefined}
                  level={goal.progress / 100}
                  over={late}
                  onOpen={() => router.push("/goals")}
                />
              );
            })}
          </Block>
        </>
      )}
    </div>
  );
}
