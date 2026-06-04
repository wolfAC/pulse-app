"use client";
import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { ViewToggle } from "@/components/ui/view-toggle";
import { useMobileContext } from "@/contexts/mobile-context";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAppLoading } from "@/hooks/use-app-loading";
import { useHabitGoals } from "@/features/goals/hooks/useGoals";
import { Goal, TabValue } from "@/features/goals/types";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { GoalCard } from "./goal-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Target } from "lucide-react";

export function GoalsTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const currentEmail = useCurrentEmail();
  const isLoading = useAppLoading();
  const { goals } = useHabitGoals({ userEmail: currentEmail });
  const [activeTab, setActiveTab] = useState<TabValue>("active");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const filteredGoals = useMemo(() => {
    if (activeTab === "all") return goals;
    return goals.filter((goal) => goal.status === activeTab);
  }, [goals, activeTab]);

  const handleEditGoal = (goal: Goal) => {
    dispatch(setLoading(true));
    router.push(`/goals/goal/edit/${goal.id}`);
  };

  const handleDeleteGoal = async (id: string) => {
    await goalsRepo.deleteHabitGoal(id);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      {/* Sticky top section */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Goals Tracker"
            description="Manage and track your goals progress"
          />
          {isMobile === false && (
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                router.push("/goals/goal/add");
              }}
              disabled={isLoading}
              className="gap-2"
              data-cy="goals-create-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" />
                  Create Goal
                </>
              )}
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
          <NavTabs
            value={activeTab}
            onValueChange={setActiveTab}
            data-cy="goals-tabs"
            tabs={[
              {
                value: "active",
                label: `Active (${goals.filter((g) => g.status === "active").length})`,
              },
              {
                value: "completed",
                label: `Completed (${goals.filter((g) => g.status === "completed").length})`,
              },
              { value: "all", label: `All (${goals.length})` },
            ]}
          />
          {isMobile === false && (
            <ViewToggle value={viewMode} onValueChange={setViewMode} />
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
        {filteredGoals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No goals found"
            description="Create your first goal to start tracking your progress and achieving your milestones."
            action={{
              label: "Create Goal",
              onClick: () => {
                dispatch(setLoading(true));
                router.push("/goals/goal/add");
              },
            }}
          />
        ) : (
          <div
            className={
              viewMode === "grid"
                ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                : "flex flex-col gap-4"
            }
          >
            {filteredGoals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                onEdit={handleEditGoal}
                onDelete={handleDeleteGoal}
              />
            ))}
          </div>
        )}
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={() => {
            dispatch(setLoading(true));
            router.push("/goals/goal/add");
          }}
          disabled={isLoading}
          size="icon"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          data-cy="goals-fab-button"
          aria-label="Create goal"
        >
          {isLoading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
