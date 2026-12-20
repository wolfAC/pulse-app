"use client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { useMobileContext } from "@/contexts/mobile-context";
import { useEmptyStateVisible } from "@/hooks/useEmptyStateVisible";
import { useGoals } from "@/features/goals/hooks/queries";
import { Goal, TabValue } from "@/features/goals/types";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { useDeleteGoal } from "@/features/goals/hooks/mutations";
import { Plus, Target } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { GoalCard } from "./goal-card";
import { GoalsTrackerSkeleton } from "./goals-tracker-skeleton";

export function GoalsTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const { isMobile } = useMobileContext();
  // The empty state has its own add button, so skip the FAB while it shows.
  const hasEmptyState = useEmptyStateVisible();
  const currentEmail = useCurrentEmail();
  const isLoading = isNavigating;
  const { goals: allGoals, isLoading: goalsLoading } = useGoals({ userEmail: currentEmail });
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const goals = activeContext === "all" ? allGoals : allGoals.filter((g) => (g.context ?? "personal") === activeContext);
  const deleteGoal = useDeleteGoal();
  const [activeTab, setActiveTab] = useState<TabValue>("active");

  const abandonedGoals = goals.filter((g) => g.status === "abandoned");
  // Abandoned goals get their own tab only while any exist, so they stay
  // reachable for editing/deleting without an "All" tab.
  const tabs: { value: TabValue; label: string }[] = [
    {
      value: "active",
      label: `Active (${goals.filter((g) => g.status === "active").length})`,
    },
    {
      value: "completed",
      label: `Completed (${goals.filter((g) => g.status === "completed").length})`,
    },
    ...(abandonedGoals.length > 0
      ? [{ value: "abandoned" as const, label: `Abandoned (${abandonedGoals.length})` }]
      : []),
  ];

  const currentTab: TabValue =
    activeTab === "abandoned" && abandonedGoals.length === 0 ? "active" : activeTab;

  if (goalsLoading) return <GoalsTrackerSkeleton />;

  const handleEditGoal = (goal: Goal) => {
    navigate(`/goals/edit/${goal.id}`);
  };

  const handleDeleteGoal = async (id: string) => {
    try {
      await deleteGoal.mutateAsync(id);
      toast({
        title: "Goal deleted",
        description: "Your goal has been deleted successfully.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete goal",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while deleting your goal.",
      });
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Goals Tracker"
          description="Manage and track your goals progress"
          className="mb-0"
        />
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
          {goals.length > 0 && (
          <div data-cy="goals-tabs" className="min-w-0 flex-1 lg:flex-none">
            <NavTabs
              value={currentTab}
              onValueChange={(v) => setActiveTab(v as TabValue)}
              tabs={tabs}
            />
          </div>
          )}
          {isMobile === false && (
            <Button
              onClick={() => {
                navigate("/goals/add");
              }}
              disabled={isLoading}
              className="gap-2 min-w-35"
              data-cy="goals-create-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" />
                  Add New
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
      >
        <TabbedCarousel
          value={currentTab}
          onValueChange={(v) => setActiveTab(v as TabValue)}
          tabs={tabs}
          swipeable={goals.length > 0}
        >
          <div className="size-full overflow-y-auto no-scrollbar">
            {goals.filter((g) => g.status === "active").length === 0 ? (
              <EmptyState
                icon={Target}
                centered
                title="No active goals"
                description="You don't have any active goals. Create one to start tracking your progress!"
                isLoading={isLoading}
                action={{
                  label: "Add Goal",
                  onClick: () => {
                    navigate("/goals/add");
                  },
                }}
              />
            ) : (
              <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {goals
                  .filter((g) => g.status === "active")
                  .map((goal) => (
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
          <div className="size-full overflow-y-auto no-scrollbar">
            {goals.filter((g) => g.status === "completed").length === 0 ? (
              <EmptyState
                icon={Target}
                centered
                title="No completed goals"
                description="You haven't completed any goals yet. Keep pushing!"
                isLoading={isLoading}
                action={{
                  label: "Add Goal",
                  onClick: () => {
                    navigate("/goals/add");
                  },
                }}
              />
            ) : (
              <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {goals
                  .filter((g) => g.status === "completed")
                  .map((goal) => (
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
          {abandonedGoals.length > 0 && (
            <div className="size-full overflow-y-auto no-scrollbar">
              <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {abandonedGoals.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    onEdit={handleEditGoal}
                    onDelete={handleDeleteGoal}
                  />
                ))}
              </div>
            </div>
          )}
        </TabbedCarousel>
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && !hasEmptyState && (
        <Button
          onClick={() => {
            navigate("/goals/add");
          }}
          disabled={isLoading}
          size="icon"
          className="fixed fab-above-dock right-4 size-14 rounded-2xl shadow-float z-50 [&_svg]:size-6"
          data-cy="goals-fab-button"
          aria-label="Add goal"
        >
          {isLoading ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
