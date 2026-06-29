import { useLiveQuery } from "dexie-react-hooks";
import { goalsRepo } from "@/repositories/goalsRepo";
import { typedDb } from "@/db/dexie";
import { Goal, SavingsGoal } from "@/db/entities";
import { GoalOptions } from "../types";

export function useGoals({ userEmail }: GoalOptions = {}) {
  const goals = useLiveQuery(async () => {
    return await goalsRepo.getGoals(userEmail);
  }, [userEmail]);

  return {
    goals: (goals || []) as Goal[],
    isLoading: goals === undefined,
  };
}

export function useSavingsGoals({ userEmail }: GoalOptions = {}) {
  const goals = useLiveQuery(async () => {
    return await goalsRepo.getSavingsGoals(userEmail);
  }, [userEmail]);

  return {
    goals: (goals || []) as SavingsGoal[],
    isLoading: goals === undefined,
  };
}

export function useSavingsGoal(id: string | undefined) {
  const goal = useLiveQuery(async () => {
    if (!id) return null;
    return await typedDb.savingsGoals.get(id);
  }, [id]);

  return {
    goal: goal as SavingsGoal | undefined,
    isLoading: goal === undefined,
  };
}

export function useGoal(id: string | undefined) {
  // Wrap the result with the queried id so we can detect stale results.
  // When `id` changes, useLiveQuery returns the previous result until the new
  // observable emits. Without this wrapper, `goal === null` with the new id
  // looks identical to "goal not found" — triggering a premature navigate-back.
  const raw = useLiveQuery(async () => {
    if (!id) return { forId: "", result: null };
    const result = (await typedDb.goals.get(id)) ?? null;
    return { forId: id, result };
  }, [id]);

  // raw === undefined: query in flight (loading)
  // raw.forId !== id: stale result from the previous id — treat as loading
  const isStale = raw !== undefined && raw.forId !== (id ?? "");
  const isLoading = raw === undefined || isStale;

  return {
    goal: isLoading ? undefined : (raw!.result as Goal | null),
    isLoading,
  };
}
