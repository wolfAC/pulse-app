import { Target } from "lucide-react";

import { Level, Row } from "@/components/ui/plate-parts";
import { capitalizeFirst } from "@/lib/utils";
import { Goal } from "../types";

/** "14 February", with the year when it is another one. */
export function goalDate(time: number | string): string {
  const d = new Date(time);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

function subLine(goal: Goal): string | undefined {
  if (goal.status === "completed") return `Done on ${goalDate(goal.updatedAt)}`;
  if (goal.status === "abandoned") return "Abandoned";
  const next = [...(goal.milestones ?? []), ...(goal.tasks ?? [])].find((s) => !s.completed);
  if (next) return `Next: ${next.title}`;
  return goal.description ? capitalizeFirst(goal.description) : undefined;
}

export function GoalRow({ goal, onEdit }: { goal: Goal; onEdit: () => void }) {
  const title = capitalizeFirst(goal.title);
  const progress = goal.progress ?? 0;
  const sub = subLine(goal);
  return (
    <Row
      data-cy="goal-card"
      icon={Target}
      title={<span data-cy="goal-title">{title}</span>}
      sub={sub && <span className="line-clamp-1">{sub}</span>}
      value={`${progress}%`}
      valueSub={goal.status !== "completed" && goal.dueDate ? goalDate(goal.dueDate) : undefined}
      onOpen={onEdit}
      openLabel={`Edit ${title}`}
      openCy="goal-edit-button"
    >
      <Level value={progress / 100} label="Goal progress" className="mt-2.5 basis-full" />
    </Row>
  );
}
