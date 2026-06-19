"use client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { ViewToggle } from "@/components/ui/view-toggle";
import { useMobileContext } from "@/contexts/mobile-context";
import { useGoals } from "@/features/goals/hooks/useGoals";
import { Goal, TabValue } from "@/features/goals/types";
import { useAppLoading } from "@/hooks/use-app-loading";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { goalsRepo } from "@/repositories/goalsRepo";
import { setLoading } from "@/store/slices/app";
import { Plus, Target } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { GoalCard } from "./goal-card";
import { GoalsTrackerSkeleton } from "./goals-tracker-skeleton";

export function GoalsTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const currentEmail = useCurrentEmail();
  const isLoading = useAppLoading();
  const { goals, isLoading: goalsLoading } = useGoals({ userEmail: currentEmail });
  const [activeTab, setActiveTab] = useState<TabValue>("active");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  if (goalsLoading) return <GoalsTrackerSkeleton />;

  const handleEditGoal = (goal: Goal) => {
    dispatch(setLoading(true));
    router.push(`/goals/edit/${goal.id}`);
  };

  const handleDeleteGoal = async (id: string) => {
    try {
      await goalsRepo.deleteGoal(id);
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
      <div className="flex flex-col ">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Goals Tracker"
            description="Manage and track your goals progress"
          />
          {isMobile === false && (
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                router.push("/goals/add");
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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 lg:p-6">
          <div data-cy="goals-tabs">
            <NavTabs
              value={activeTab}
              onValueChange={setActiveTab}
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
          </div>
          {isMobile === false && (
            <ViewToggle value={viewMode} onValueChange={setViewMode} />
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <TabbedCarousel
          value={activeTab}
          onValueChange={setActiveTab}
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
        >
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {goals.filter((g) => g.status === "active").length === 0 ? (
              <EmptyState
                icon={Target}
                title="No active goals"
                description="You don't have any active goals. Create one to start tracking your progress!"
                isLoading={isLoading}
                action={{
                  label: "Create Goal",
                  onClick: () => {
                    dispatch(setLoading(true));
                    router.push("/goals/add");
                  },
                }}
              />
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "stagger-grid flex flex-col gap-4"
                }
              >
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
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {goals.filter((g) => g.status === "completed").length === 0 ? (
              <EmptyState
                icon={Target}
                title="No completed goals"
                description="You haven't completed any goals yet. Keep pushing!"
                isLoading={isLoading}
                action={{
                  label: "Create Goal",
                  onClick: () => {
                    dispatch(setLoading(true));
                    router.push("/goals/add");
                  },
                }}
              />
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "stagger-grid flex flex-col gap-4"
                }
              >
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
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            {goals.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No goals found"
                description="Create your first goal to start tracking your progress and achieving your milestones."
                isLoading={isLoading}
                action={{
                  label: "Create Goal",
                  onClick: () => {
                    dispatch(setLoading(true));
                    router.push("/goals/add");
                  },
                }}
              />
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    : "stagger-grid flex flex-col gap-4"
                }
              >
                {goals.map((goal) => (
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
        </TabbedCarousel>
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={() => {
            dispatch(setLoading(true));
            router.push("/goals/add");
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
