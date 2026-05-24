import { useLiveQuery } from 'dexie-react-hooks';
import { goalsRepo } from '../repositories/goalsRepo';
import { HabitGoal, SavingsGoal } from '../lib/types/db';
import { typedDb } from '../db/dexie';

interface GoalOptions {
  userEmail?: string;
}

export function useHabitGoals({ userEmail }: GoalOptions = {}) {
  const goals = useLiveQuery(
    async () => {
      return await goalsRepo.getHabitGoals(userEmail);
    },
    [userEmail]
  );

  return {
    goals: (goals || []) as HabitGoal[],
    isLoading: goals === undefined,
  };
}

export function useSavingsGoals({ userEmail }: GoalOptions = {}) {
  const goals = useLiveQuery(
    async () => {
      return await goalsRepo.getSavingsGoals(userEmail);
    },
    [userEmail]
  );

  return {
    goals: (goals || []) as SavingsGoal[],
    isLoading: goals === undefined,
  };
}

export function useSavingsGoal(id: string | undefined) {
  const goal = useLiveQuery(
    async () => {
      if (!id) return null;
      return await typedDb.savingsGoals.get(id);
    },
    [id]
  );

  return {
    goal: goal as SavingsGoal | undefined,
    isLoading: goal === undefined,
  };
}

export function useHabitGoal(id: string | undefined) {
  const goal = useLiveQuery(
    async () => {
      if (!id) return null;
      return await typedDb.goals.get(id);
    },
    [id]
  );

  return {
    goal: goal as HabitGoal | undefined,
    isLoading: goal === undefined,
  };
}
