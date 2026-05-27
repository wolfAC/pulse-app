import { useLiveQuery } from "dexie-react-hooks";
import { healthRepo } from "@/repositories/healthRepo";
import {
  HealthEntry,
  HealthMedicine,
  HealthMedicineLog,
  HealthWorkout,
} from "@/db/types";
import { HealthOptions } from "../types";

export function useHealth({ userEmail }: HealthOptions = {}) {
  const entries = useLiveQuery(
    async () => await healthRepo.getEntries(userEmail),
    [userEmail],
  );

  const workouts = useLiveQuery(
    async () => await healthRepo.getWorkouts(userEmail),
    [userEmail],
  );

  const medicines = useLiveQuery(
    async () => await healthRepo.getMedicines(userEmail),
    [userEmail],
  );

  const logs = useLiveQuery(
    async () => await healthRepo.getLogs(userEmail),
    [userEmail],
  );

  return {
    entries: (entries || []) as HealthEntry[],
    workouts: (workouts || []) as HealthWorkout[],
    medicines: (medicines || []) as HealthMedicine[],
    medicineLogs: (logs || []) as HealthMedicineLog[],
    isLoading:
      entries === undefined ||
      workouts === undefined ||
      medicines === undefined ||
      logs === undefined,
  };
}
