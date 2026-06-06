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
  const goal = useLiveQuery(async () => {
    if (!id) return null;
    return await typedDb.goals.get(id);
  }, [id]);

  return {
    goal: goal as Goal | undefined,
    isLoading: goal === undefined,
  };
}
