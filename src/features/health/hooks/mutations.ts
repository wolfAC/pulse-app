import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { healthRepo } from "@/repositories/healthRepo";

// Mutation hooks: call the repo, then invalidate. No toasts here — the page owns feedback.

function useInvalidateHealth() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.health.all });
}

export function useCreateHealthEntry() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (input: Parameters<typeof healthRepo.createEntry>[0]) => healthRepo.createEntry(input),
    onSuccess: invalidate,
  });
}

export function useUpdateHealthEntry() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof healthRepo.updateEntry>[1] }) =>
      healthRepo.updateEntry(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteHealthEntry() {
  const invalidate = useInvalidateHealth();
  return useMutation({ mutationFn: (id: string) => healthRepo.deleteEntry(id), onSuccess: invalidate });
}

export function useCreateWorkout() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (input: Parameters<typeof healthRepo.createWorkout>[0]) => healthRepo.createWorkout(input),
    onSuccess: invalidate,
  });
}

export function useUpdateWorkout() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof healthRepo.updateWorkout>[1] }) =>
      healthRepo.updateWorkout(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteWorkout() {
  const invalidate = useInvalidateHealth();
  return useMutation({ mutationFn: (id: string) => healthRepo.deleteWorkout(id), onSuccess: invalidate });
}

export function useCreateMedicine() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (input: Parameters<typeof healthRepo.createMedicine>[0]) => healthRepo.createMedicine(input),
    onSuccess: invalidate,
  });
}

export function useUpdateMedicine() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof healthRepo.updateMedicine>[1] }) =>
      healthRepo.updateMedicine(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteMedicine() {
  const invalidate = useInvalidateHealth();
  return useMutation({ mutationFn: (id: string) => healthRepo.deleteMedicine(id), onSuccess: invalidate });
}

export function useLogMedicine() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (input: Parameters<typeof healthRepo.logMedicine>[0]) => healthRepo.logMedicine(input),
    onSuccess: invalidate,
  });
}

export function useUnlogMedicine() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (args: { userEmail: string; medicineId: string; date: Parameters<typeof healthRepo.unlogMedicine>[2] }) =>
      healthRepo.unlogMedicine(args.userEmail, args.medicineId, args.date),
    onSuccess: invalidate,
  });
}
