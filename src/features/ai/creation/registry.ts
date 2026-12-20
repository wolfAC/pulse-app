import { budgetAction } from "./actions/budget";
import { eventAction } from "./actions/event";
import { goalAction } from "./actions/goal";
import { habitAction } from "./actions/habit";
import { medicineAction, vitalAction, workoutAction } from "./actions/health";
import { savingsAction } from "./actions/savings";
import type { ActionSpec } from "./types";

/**
 * Every action the assistant can run from chat. Adding a tracker is adding one spec here.
 * Order matters when two could match one sentence: the first wins ("savings goal" before "goal").
 * Transactions are not here: "add expense 450 lunch" has its own draft card (script, then model, then ask, then learn).
 */
export const ACTIONS: readonly ActionSpec[] = [savingsAction, goalAction, habitAction, eventAction, budgetAction, workoutAction, medicineAction, vitalAction];

export const actionByName = (name: string): ActionSpec | undefined => ACTIONS.find((a) => a.name === name);

/** The action a sentence asks for, decided by code alone. */
export const detectAction = (text: string): ActionSpec | undefined => ACTIONS.find((a) => a.matches(text));
