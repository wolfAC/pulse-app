import { typedDb } from "@/db/dexie";
import { normalizeText } from "../text";

export function generateWorkoutKey(
  date: string,
  type: string,
  name: string,
): string {
  return `${date}_${type}_${normalizeText(name)}`;
}

export async function isDuplicateWorkout(key: string): Promise<boolean> {
  const existing = await typedDb.healthWorkouts
    .where("workoutKey")
    .equals(key)
    .first();

  return !!existing;
}
