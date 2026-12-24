import { SyncableEntity } from "@/db/base/syncable";

import type { LearningItemType } from "./index";

export type PlanLevel = "beginner" | "intermediate" | "advanced";
export type PlanStatus = "active" | "completed" | "paused" | "abandoned";
/** Who wrote the steps: the on-device model, or the built-in skeleton used when it is unavailable. */
export type PlanOrigin = "model" | "fallback";

export const PLAN_LEVELS: readonly PlanLevel[] = ["beginner", "intermediate", "advanced"];
export const PLAN_STATUSES: readonly PlanStatus[] = ["active", "completed", "paused", "abandoned"];

export interface PlanStep {
  id: string;
  title: string;
  /** What kind of learning item this step becomes when the user starts it. */
  kind: LearningItemType;
  /** Planned effort in hours. Computed by code from the plan's hours and weeks, never by the model. */
  estHours: number;
  /** Epoch ms. Computed by code from the plan's start date and the steps before it. */
  dueDate?: number;
  done: boolean;
  /** Epoch ms. */
  completedAt?: number;
  /** The Learning Item this step was started as or linked to. */
  learningItemId?: string;
  notes?: string;
}

export interface PlanPhase {
  id: string;
  title: string;
  /** One sentence: what the learner can do after this phase. */
  goal: string;
  steps: PlanStep[];
}

/** The fields a plan has of its own, apart from the sync fields every stored record carries. */
export interface LearningPlanFields {
  userEmail: string;
  topic: string;
  /** Lower-cased topic plus start day; the Drive sync de-dupes on it. */
  planKey: string;
  level: PlanLevel;
  hoursPerWeek: number;
  targetWeeks: number;
  /** Epoch ms. */
  startDate: number;
  status: PlanStatus;
  phases: PlanPhase[];
  generatedBy: PlanOrigin;
  /** Bumped on every edit of the steps, so a reader can tell the plan changed. */
  version: number;
  /** Epoch ms of the last time the user looked at the pace check. */
  lastReviewedAt?: number;
}

/** A saved learning plan. Drafts are never stored: they live in the wizard until approved. */
export interface LearningPlan extends SyncableEntity, LearningPlanFields {
  id: string;
}

/** What the wizard produces and the repo stores. The repo adds the id, key, version, timestamps and sync fields. */
export type NewLearningPlan = Omit<LearningPlanFields, "planKey" | "version">;

/** The inputs of the first wizard step. */
export interface PlanRequest {
  topic: string;
  level: PlanLevel;
  hoursPerWeek: number;
  targetWeeks: number;
}

/** A plan being shaped in the wizard: everything a plan has except what saving adds. */
export type LearningPlanDraft = Omit<NewLearningPlan, "userEmail" | "status" | "startDate"> & { startDate?: number };

export type PlanPace = "ahead" | "on-track" | "behind";
