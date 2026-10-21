import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { habitsRepo } from "@/repositories/habitsRepo";

// Mutation hooks: call the repo, then invalidate. No toasts here — the page owns feedback.

type NewHabitInput = Parameters<typeof habitsRepo.add>[0];
type HabitChanges = Parameters<typeof habitsRepo.update>[1];

function useInvalidateHabits() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.habits.all });
}

export function useAddHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({ mutationFn: (input: NewHabitInput) => habitsRepo.add(input), onSuccess: invalidate });
}

export function useUpdateHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: HabitChanges }) => habitsRepo.update(id, changes),
    onSuccess: invalidate,
  });
}

export function useDeleteHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({ mutationFn: (id: string) => habitsRepo.softDelete(id), onSuccess: invalidate });
}

export function useCheckInHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: ({ habitId, date, note }: { habitId: string; date: number; note?: string }) =>
      habitsRepo.checkIn(habitId, date, note),
    onSuccess: invalidate,
  });
}

export function useUndoCheckInHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: ({ habitId, date }: { habitId: string; date: number }) => habitsRepo.undoCheckIn(habitId, date),
    onSuccess: invalidate,
  });
}
