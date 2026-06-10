import { useLiveQuery } from "dexie-react-hooks";
import { habitsRepo } from "@/repositories/habitsRepo";
import { Habit } from "../types";

export function useHabitStats(habitId: string | undefined) {
  const stats = useLiveQuery(async () => {
    if (!habitId) return null;

    const streak = await habitsRepo.calculateStreak(habitId);
    const checkIns = await habitsRepo.getCheckIns(habitId);

    return {
      streak,
      totalCheckIns: checkIns.length,
      completionRate: 0, // Would calculate based on frequency and time
    };
  }, [habitId]);

  return {
    stats,
    isLoading: stats === undefined,
  };
}
