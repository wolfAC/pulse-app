import type { Habit } from "../types";

/** Whether a habit is meant to be done on that day. */
export function isDueOn(habit: Pick<Habit, "frequency" | "frequencyDays">, date: Date): boolean {
  return habit.frequency === "daily" || (habit.frequency === "custom" && !!habit.frequencyDays?.includes(date.getDay()));
}
