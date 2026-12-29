"use client";

import { Target } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { PlateScreen } from "@/components/layout/plate-screen";
import { EmptyState } from "@/components/ui/empty-state";
import { Block } from "@/components/ui/plate-parts";
import { ScreenSkeleton } from "@/components/ui/screen-skeleton";
import { useGoals } from "@/features/goals/hooks/queries";
import { Goal, TabValue } from "@/features/goals/types";
import { useGoalsLead } from "@/features/navigation/hooks/use-area-leads";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { GoalRow } from "./goal-card";

const LABELS: Record<TabValue, string> = { active: "Active", completed: "Completed", abandoned: "Abandoned" };
const EMPTY: Record<TabValue, { title: string; description: string }> = {
  active: { title: "No active goals", description: "Add one to start tracking your progress." },
  completed: { title: "Nothing completed yet", description: "Goals you reach wait here." },
  abandoned: { title: "Nothing abandoned", description: "Goals you set aside wait here." },
};

/** The figure over the finished and the set-aside goals. */
function countLead(goals: Goal[], tab: "completed" | "abandoned") {
  const last = goals.length ? Math.max(...goals.map((g) => g.updatedAt)) : undefined;
  const noun = goals.length === 1 ? "goal" : "goals";
  return {
    value: String(goals.length),
    label: tab === "completed" ? `${noun} reached` : `${noun} set aside`,
    note: tab === "completed" && last ? `The last one in ${new Date(last).toLocaleDateString("en-GB", { month: "long" })}` : undefined,
  };
}

export function GoalsTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const currentEmail = useCurrentEmail();
  const { goals: allGoals, isLoading } = useGoals({ userEmail: currentEmail });
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const goals = activeContext === "all" ? allGoals : allGoals.filter((g) => (g.context ?? "personal") === activeContext);
  const activeLead = useGoalsLead();
  const [activeTab, setActiveTab] = useState<TabValue>("active");

  if (isLoading) return <ScreenSkeleton />;

  // Abandoned goals get their own tab only while any exist, so they stay reachable.
  const hasAbandoned = goals.some((g) => g.status === "abandoned");
  const tab: TabValue = activeTab === "abandoned" && !hasAbandoned ? "active" : activeTab;
  const tabs = (["active", "completed", "abandoned"] as const)
    .filter((value) => value !== "abandoned" || hasAbandoned)
    .map((value) => ({ value, label: LABELS[value], dataCy: `goals-tab-${value}` }));
  const shown = goals.filter((g) => g.status === tab);
  const add = { label: "Add goal", onClick: () => navigate("/goals/add"), disabled: isNavigating, dataCy: "goals" };

  return (
    <PlateScreen lead={tab === "active" ? activeLead : countLead(shown, tab)} tabs={tabs} value={tab} onValueChange={setActiveTab} add={add}>
      {shown.length === 0 ? (
        <EmptyState icon={Target} {...EMPTY[tab]} action={{ label: "Add goal", onClick: add.onClick }} isLoading={isNavigating} />
      ) : (
        <Block aria-label={LABELS[tab]} lifted>
          {shown.map((goal) => (
            <GoalRow key={goal.id} goal={goal} onEdit={() => navigate(`/goals/edit/${goal.id}`)} />
          ))}
        </Block>
      )}
    </PlateScreen>
  );
}
