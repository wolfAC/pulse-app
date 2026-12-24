import { z } from "zod";

export const PLAN_LIMITS = {
  topicMax: 80,
  phasesMax: 8,
  stepsPerPhaseMax: 10,
  stepTitleMax: 100,
  phaseTitleMax: 80,
  phaseGoalMax: 160,
  hoursPerWeek: { min: 1, max: 60 },
  weeks: { min: 1, max: 52 },
  stepHoursMax: 200,
} as const;

const STEP_KINDS = [
  "course",
  "book",
  "certification",
  "video",
  "workshop",
  "skill-practice",
  "drill",
  "project",
  "research",
  "problem-solving",
  "architecture-design",
  "podcast",
  "article",
  "mentoring",
  "custom",
] as const;

export const planRequestSchema = z.object({
  topic: z.string().trim().min(2, "Name what you want to learn").max(PLAN_LIMITS.topicMax),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  hoursPerWeek: z.number().int().min(PLAN_LIMITS.hoursPerWeek.min).max(PLAN_LIMITS.hoursPerWeek.max),
  targetWeeks: z.number().int().min(PLAN_LIMITS.weeks.min).max(PLAN_LIMITS.weeks.max),
});

export const planStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(2).max(PLAN_LIMITS.stepTitleMax),
  kind: z.enum(STEP_KINDS),
  estHours: z.number().min(0).max(PLAN_LIMITS.stepHoursMax),
  dueDate: z.number().optional(),
  done: z.boolean(),
  completedAt: z.number().optional(),
  learningItemId: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export const planPhaseSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(2).max(PLAN_LIMITS.phaseTitleMax),
  goal: z.string().trim().max(PLAN_LIMITS.phaseGoalMax),
  steps: z.array(planStepSchema).min(1).max(PLAN_LIMITS.stepsPerPhaseMax),
});

export const learningPlanSchema = planRequestSchema.extend({
  userEmail: z.string().min(1),
  startDate: z.number(),
  status: z.enum(["active", "completed", "paused", "abandoned"]),
  phases: z.array(planPhaseSchema).min(1).max(PLAN_LIMITS.phasesMax),
  generatedBy: z.enum(["model", "fallback"]),
  lastReviewedAt: z.number().optional(),
});

export type PlanRequestInput = z.infer<typeof planRequestSchema>;
