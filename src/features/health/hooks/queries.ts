import { useQueries, useQuery } from "@tanstack/react-query";

import { HealthEntry, HealthMedicine, HealthMedicineLog, HealthWorkout } from "@/db/types";
import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { healthRepo } from "@/repositories/healthRepo";

import { HealthOptions } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.health.all`.

/** Entries, workouts, medicines and medicine logs for a user, loaded in parallel. */
export function useHealth({ userEmail }: HealthOptions = {}) {
  const email = userEmail ?? "";
  const [entries, workouts, medicines, logs] = useQueries({
    queries: [
      { queryKey: [...keys.health.list(email), "entries"], queryFn: () => healthRepo.getEntries(userEmail), ...localQueryOptions },
      { queryKey: [...keys.health.list(email), "workouts"], queryFn: () => healthRepo.getWorkouts(userEmail), ...localQueryOptions },
      { queryKey: [...keys.health.list(email), "medicines"], queryFn: () => healthRepo.getMedicines(userEmail), ...localQueryOptions },
      { queryKey: [...keys.health.list(email), "logs"], queryFn: () => healthRepo.getLogs(userEmail), ...localQueryOptions },
    ],
  });

  return {
    entries: (entries.data ?? []) as HealthEntry[],
    workouts: (workouts.data ?? []) as HealthWorkout[],
    medicines: (medicines.data ?? []) as HealthMedicine[],
    medicineLogs: (logs.data ?? []) as HealthMedicineLog[],
    isLoading: entries.isPending || workouts.isPending || medicines.isPending || logs.isPending,
  };
}

export function useMedicine(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.health.detail(id ?? ""),
    queryFn: async () => (await healthRepo.getMedicineById(id as string)) ?? null,
    enabled: !!id,
    ...localQueryOptions,
  });
  return { medicine: query.data ?? undefined, isLoading: query.isPending };
}
