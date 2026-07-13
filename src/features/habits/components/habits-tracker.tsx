"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import { useMobileContext } from "@/contexts/mobile-context";
import { useHabitCheckIn } from "@/features/habits/hooks/useHabitCheckIn";
import {
  useHabits,
  useTodayCheckIns,
  useWeekCheckIns,
} from "@/features/habits/hooks/useHabits";
import { habitsRepo } from "@/repositories/habitsRepo";
import { toast } from "@/hooks/use-toast";
import { useAppLoading } from "@/hooks/use-app-loading";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { setLoading } from "@/store/slices/app";
import { Flame, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { HabitCard } from "./habit-card";
import { HabitsTrackerSkeleton } from "./habits-tracker-skeleton";

type TabValue = "today" | "active" | "archived" | "all";

export function HabitsTracker() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const isLoading = useAppLoading();

  const currentEmail = useCurrentEmail();
  const { habits: allHabits, isLoading: habitsLoading } = useHabits(
    currentEmail ?? undefined,
  );
  const activeContext = useSelector(
    (state: RootState) => state.app.activeContext,
  );
  const habits =
    activeContext === "all"
      ? allHabits
      : allHabits.filter((h) => (h.context ?? "personal") === activeContext);
  const { checkInIds } = useTodayCheckIns();
  const { checkIn, undoCheckIn } = useHabitCheckIn();
  const { checkInDatesByHabit } = useWeekCheckIns(habits.map((h) => h.id));

  const [activeTab, setActiveTab] = useState<TabValue>("today");

  // Last 7 calendar days (oldest first, today last), as epoch-ms start-of-day.
  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return d.getTime();
    });
  }, []);

  const getWeekCompletions = (habitId: string): boolean[] => {
    const dates = checkInDatesByHabit.get(habitId);
    return last7Days.map((day) => Boolean(dates?.has(day)));
  };

  const [pendingHabitIds, setPendingHabitIds] = useState<Set<string>>(
    new Set(),
  );

  const handleCheckInToday = async (habitId: string) => {
    if (pendingHabitIds.has(habitId)) return;
    setPendingHabitIds((prev) => new Set(prev).add(habitId));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    try {
      await checkIn(habitId, today.getTime());
      toast({
        title: "Checked in",
        description: "Nice work — your habit is marked done for today.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Check-in failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not check in for this habit.",
      });
    } finally {
      setPendingHabitIds((prev) => {
        const next = new Set(prev);
        next.delete(habitId);
        return next;
      });
    }
  };

  const handleUndoToday = async (habitId: string) => {
    if (pendingHabitIds.has(habitId)) return;
    setPendingHabitIds((prev) => new Set(prev).add(habitId));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    try {
      await undoCheckIn(habitId, today.getTime());
      toast({
        title: "Check-in undone",
        description: "Today's check-in has been removed.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to undo check-in",
        description:
          error instanceof Error
            ? error.message
            : "Could not undo the check-in.",
      });
    } finally {
      setPendingHabitIds((prev) => {
        const next = new Set(prev);
        next.delete(habitId);
        return next;
      });
    }
  };

  const handleDelete = async (habitId: string) => {
    try {
      await habitsRepo.softDelete(habitId);
      toast({
        title: "Habit deleted",
        description: "The habit has been removed.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete habit",
        description:
          error instanceof Error
            ? error.message
            : "Could not delete the habit.",
      });
    }
  };

  const filteredHabits = useMemo(() => {
    if (!habits) return [];

    const todayDayIndex = new Date().getDay(); // 0-6

    return habits.filter((h) => {
      if (activeTab === "all") return true;
      if (activeTab === "archived") return h.isArchived;
      if (activeTab === "active") return !h.isArchived;
      if (activeTab === "today") {
        const isDueToday =
          h.frequency === "daily" ||
          (h.frequency === "custom" &&
            h.frequencyDays?.includes(todayDayIndex));

        return !h.isArchived && isDueToday && !checkInIds.has(h.id);
      }
      return true;
    });
  }, [habits, activeTab, checkInIds]);

  if (habitsLoading) {
    return <HabitsTrackerSkeleton />;
  }

  // Correct tab labels based on counts
  const tabConfigs = [
    {
      value: "all" as TabValue,
      label: `All (${habits.length})`,
    },
    {
      value: "today" as TabValue,
      label: `Today (${
        habits.filter((h) => {
          const todayDayIndex = new Date().getDay();
          const isDueToday =
            h.frequency === "daily" ||
            (h.frequency === "custom" &&
              h.frequencyDays?.includes(todayDayIndex));
          return !h.isArchived && isDueToday && !checkInIds.has(h.id);
        }).length
      })`,
    },
    {
      value: "active" as TabValue,
      label: `Active (${habits.filter((h) => !h.isArchived).length})`,
    },
    {
      value: "archived" as TabValue,
      label: `Archived (${habits.filter((h) => h.isArchived).length})`,
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Habits Tracker"
          description="Track your daily routines and build lasting habits"
          className="mb-0"
        />
        <div className="flex items-center gap-3 shrink-0">
          <NavTabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as TabValue)}
            tabs={tabConfigs}
          />
          {isMobile === false && (
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                router.push("/habits/add");
              }}
              disabled={isLoading}
              className="gap-2 min-w-35"
              data-cy="habits-add-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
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
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <TabbedCarousel
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as TabValue)}
          tabs={tabConfigs}
        >
          {tabConfigs.map((tab) => (
            <div
              key={tab.value}
              className="h-full w-full overflow-y-auto no-scrollbar"
            >
              {activeTab === tab.value && filteredHabits.length === 0 ? (
                <EmptyState
                  icon={Flame}
                  centered
                  title={`No habits ${tab.value}`}
                  description={
                    tab.value === "today"
                      ? "You're all caught up for today! Great job."
                      : "You haven't added any habits yet. Start building a better routine!"
                  }
                  isLoading={isLoading}
                  action={{
                    label: "Create Habit",
                    onClick: () => {
                      dispatch(setLoading(true));
                      router.push("/habits/add");
                    },
                  }}
                />
              ) : (
                <div className="stagger-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredHabits.map((habit) => (
                    <HabitCard
                      key={habit.id}
                      habit={habit}
                      viewMode="grid"
                      isCheckedInToday={checkInIds.has(habit.id)}
                      weekCompletions={getWeekCompletions(habit.id)}
                      isCheckInPending={pendingHabitIds.has(habit.id)}
                      onCheckIn={() => handleCheckInToday(habit.id)}
                      onUndo={() => handleUndoToday(habit.id)}
                      onEdit={() => router.push(`/habits/edit/${habit.id}`)}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </TabbedCarousel>
      </div>

      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={() => {
            dispatch(setLoading(true));
            router.push("/habits/add");
          }}
          disabled={isLoading}
          size="icon"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          data-cy="habits-add-button"
          aria-label="Create habit"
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
