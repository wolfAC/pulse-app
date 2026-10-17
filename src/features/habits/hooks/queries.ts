import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { habitsRepo } from "@/repositories/habitsRepo";

import { Habit } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.habits.all`.

export function useHabits(userEmail?: string) {
  const query = useQuery({
    queryKey: keys.habits.list(userEmail ?? ""),
    queryFn: () => habitsRepo.getAll(userEmail),
    ...localQueryOptions,
  });
  return { habits: (query.data ?? []) as Habit[], isLoading: query.isPending };
}

export function useHabit(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.habits.detail(id ?? ""),
    queryFn: async () => (await habitsRepo.getById(id as string)) ?? null,
    enabled: !!id,
    ...localQueryOptions,
  });
  return { habit: query.data ?? undefined, isLoading: query.isPending };
}

/** Ids of habits checked in today (soft-deleted check-ins excluded). */
export function useTodayCheckIns() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayEpoch = today.getTime();

  const query = useQuery({
    queryKey: keys.habits.checkIns(todayEpoch),
    queryFn: () => habitsRepo.getCheckInsForDate(todayEpoch),
    ...localQueryOptions,
    select: (checkIns) => new Set(checkIns.map((c) => c.habitId)),
  });
  return { checkInIds: query.data ?? new Set<string>(), isLoading: query.isPending };
}
