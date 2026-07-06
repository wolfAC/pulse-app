import { useLiveQuery } from "dexie-react-hooks";
import { habitsRepo } from "@/repositories/habitsRepo";
import { typedDb } from "@/db/dexie";
import { Habit } from "../types";

export function useHabits(userEmail?: string) {
  const habits = useLiveQuery(async () => {
    return await habitsRepo.getAll(userEmail);
  }, [userEmail]);

  return {
    habits: (habits || []) as Habit[],
    isLoading: habits === undefined,
  };
}

export function useTodayCheckIns() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayEpoch = today.getTime();

  const checkIns = useLiveQuery(async () => {
    return await typedDb.habitCheckIns
      .where("date")
      .equals(todayEpoch)
      .toArray();
  }, [todayEpoch]);

  return {
    checkInIds: new Set((checkIns || []).map(c => c.habitId)),
    isLoading: checkIns === undefined,
  };
}

export function useWeekCheckIns(habitIds: string[]) {
  const idsKey = habitIds.join(",");

  const checkIns = useLiveQuery(async () => {
    if (!idsKey) return [];
    const ids = idsKey.split(",");

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    const from = start.getTime();
    const to = Date.now();

    const results = await Promise.all(
      ids.map((id) => habitsRepo.getCheckIns(id, from, to)),
    );
    return results.flat();
  }, [idsKey]);

  const checkInDatesByHabit = new Map<string, Set<number>>();
  (checkIns || []).forEach((c) => {
    const dates = checkInDatesByHabit.get(c.habitId) ?? new Set<number>();
    dates.add(c.date);
    checkInDatesByHabit.set(c.habitId, dates);
  });

  return {
    checkInDatesByHabit,
    isLoading: checkIns === undefined,
  };
}

export function useHabit(id: string | undefined) {
  const habit = useLiveQuery(async () => {
    if (!id) return null;
    return await habitsRepo.getById(id);
  }, [id]);

  return {
    habit: habit as Habit | undefined,
    isLoading: habit === undefined,
  };
}
