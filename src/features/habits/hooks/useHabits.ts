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
