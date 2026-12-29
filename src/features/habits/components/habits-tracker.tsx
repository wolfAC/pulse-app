"use client";

import { PlateScreen } from "@/components/layout/plate-screen";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, WeekGrid } from "@/components/ui/plate-parts";
import { useCheckInHabit, useUndoCheckInHabit } from "@/features/habits/hooks/mutations";
import { useHabits, useTodayCheckIns, useWeekCheckIns } from "@/features/habits/hooks/queries";
import { isDueOn } from "@/features/habits/utils/due";
import { useHabitsLead } from "@/features/navigation/hooks/use-area-leads";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { Repeat2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { HabitRow } from "./habit-card";
import { HabitsTrackerSkeleton } from "./habits-tracker-skeleton";

type TabValue = "today" | "active" | "archived";

const TABS: { value: TabValue; label: string; dataCy: string }[] = [
  { value: "today", label: "Today", dataCy: "habits-tab-today" },
  { value: "active", label: "All", dataCy: "habits-tab-active" },
  { value: "archived", label: "Archived", dataCy: "habits-tab-archived" },
];
const TITLES: Record<TabValue, string> = { today: "Today", active: "All habits", archived: "Archived" };
const EMPTY: Record<TabValue, { title: string; description: string }> = {
  today: { title: "Nothing due today", description: "Add a habit, or enjoy the free day." },
  active: { title: "No habits yet", description: "Start with one small thing you want to do every day." },
  archived: { title: "Nothing archived", description: "Habits you put away wait here." },
};

export function HabitsTracker() {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const currentEmail = useCurrentEmail();
  const { habits: allHabits, isLoading: habitsLoading } = useHabits(
    currentEmail ?? undefined,
  );
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const habits =
    activeContext === "all"
      ? allHabits
      : allHabits.filter((h) => (h.context ?? "personal") === activeContext);
  const { checkInIds } = useTodayCheckIns();
  const checkInHabit = useCheckInHabit();
  const undoCheckInHabit = useUndoCheckInHabit();
  const lead = useHabitsLead();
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

  const [pendingHabitIds, setPendingHabitIds] = useState<Set<string>>(
    new Set(),
  );

  const handleCheckInToday = async (habitId: string) => {
    if (pendingHabitIds.has(habitId)) return;
    setPendingHabitIds((prev) => new Set(prev).add(habitId));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    try {
      await checkInHabit.mutateAsync({ habitId, date: today.getTime() });
      toast({ title: "Checked in", description: "Nice work — your habit is marked done for today." });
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
      await undoCheckInHabit.mutateAsync({ habitId, date: today.getTime() });
      toast({ title: "Check-in undone", description: "Today's check-in has been removed." });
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

  if (habitsLoading) return <HabitsTrackerSkeleton />;

  const current = habits.filter((h) => !h.isArchived);
  const shown = {
    today: current.filter((h) => isDueOn(h, new Date())),
    active: current,
    archived: habits.filter((h) => h.isArchived),
  }[activeTab];
  const days = last7Days.map((day) => new Date(day).toLocaleDateString("en-GB", { weekday: "short" }));
  const add = { label: "Add habit", onClick: () => navigate("/habits/add"), disabled: isNavigating, dataCy: "habits" };

  return (
    <PlateScreen lead={lead} tabs={TABS} value={activeTab} onValueChange={setActiveTab} add={add}>
      {shown.length === 0 ? (
        <EmptyState icon={Repeat2} {...EMPTY[activeTab]} action={activeTab === "archived" ? undefined : { label: "Add habit", onClick: add.onClick }} />
      ) : (
        <Block title={TITLES[activeTab]} lifted>
          {shown.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              isCheckedInToday={checkInIds.has(habit.id)}
              isCheckInPending={pendingHabitIds.has(habit.id)}
              onCheckIn={() => handleCheckInToday(habit.id)}
              onUndo={() => handleUndoToday(habit.id)}
              onEdit={() => router.push(`/habits/edit/${habit.id}`)}
            />
          ))}
        </Block>
      )}
      {shown.length > 0 && activeTab !== "archived" && (
        <Block title="Last 7 days">
          <WeekGrid
            days={days}
            rows={shown.map((h) => ({ id: h.id, name: h.name, done: last7Days.map((day) => Boolean(checkInDatesByHabit.get(h.id)?.has(day))) }))}
            dataCy="habit-week-strip"
          />
        </Block>
      )}
    </PlateScreen>
  );
}
