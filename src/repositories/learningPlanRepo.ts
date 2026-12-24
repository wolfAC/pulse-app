import { typedDb } from "@/db/dexie";
import type { LearningPlan, LearningPlanFields, NewLearningPlan, PlanPhase, PlanStatus } from "@/features/learning/types/plan";
import { generateId } from "@/lib/utils";

/** Lower-cased topic plus the start day, so the same plan made twice on one device is spotted. */
export function buildPlanKey(topic: string, startDate: number): string {
  const day = new Date(startDate).toISOString().slice(0, 10);
  return `${topic.toLowerCase().trim().replace(/\s+/g, " ")}::${day}`;
}

const allDone = (phases: PlanPhase[]): boolean => phases.length > 0 && phases.every((p) => p.steps.every((s) => s.done));

/** The status a plan should have after its steps changed: finishing every step completes it, undoing one reopens it. */
function statusAfterSteps(current: PlanStatus, phases: PlanPhase[]): PlanStatus {
  if (allDone(phases)) return "completed";
  return current === "completed" ? "active" : current;
}

export const learningPlanRepo = {
  async create(input: NewLearningPlan): Promise<string> {
    const planKey = buildPlanKey(input.topic, input.startDate);
    const existing = await typedDb.learningPlans
      .where("planKey")
      .equals(planKey)
      .filter((p) => !p.deleted && p.userEmail === input.userEmail)
      .first();
    if (existing) throw new Error("You already have a plan for this topic starting that day");

    const id = generateId();
    const now = Date.now();
    const record: LearningPlan = {
      ...input,
      id,
      planKey,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    };
    await typedDb.learningPlans.add(record);
    return id;
  },

  async getAll(userEmail: string): Promise<LearningPlan[]> {
    const rows = await typedDb.learningPlans.where("userEmail").equals(userEmail).toArray();
    return rows.filter((p) => !p.deleted).sort((a, b) => b.updatedAt - a.updatedAt);
  },

  /** Returns undefined for a plan that was deleted, so a stale link shows "not found". */
  async getById(id: string): Promise<LearningPlan | undefined> {
    const plan = await typedDb.learningPlans.get(id);
    return plan && !plan.deleted ? plan : undefined;
  },

  async update(id: string, changes: Partial<LearningPlanFields>): Promise<void> {
    await typedDb.learningPlans.update(id, { ...changes, updatedAt: Date.now() });
  },

  /** Replaces the phases (an edit or a re-plan) and bumps `version`. */
  async replacePhases(id: string, phases: PlanPhase[], extra: Partial<Omit<LearningPlanFields, "phases">> = {}): Promise<void> {
    const plan = await typedDb.learningPlans.get(id);
    if (!plan || plan.deleted) throw new Error("Plan not found");
    await typedDb.learningPlans.update(id, {
      ...extra,
      phases,
      version: plan.version + 1,
      status: statusAfterSteps(extra.status ?? plan.status, phases),
      updatedAt: Date.now(),
    });
  },

  /** Ticks or unticks one step and keeps the plan's status in step with it. */
  async setStepDone(id: string, stepId: string, done: boolean): Promise<void> {
    const plan = await typedDb.learningPlans.get(id);
    if (!plan || plan.deleted) throw new Error("Plan not found");
    const now = Date.now();
    let found = false;
    const phases = plan.phases.map((phase) => ({
      ...phase,
      steps: phase.steps.map((step) => {
        if (step.id !== stepId) return step;
        found = true;
        return { ...step, done, completedAt: done ? now : undefined };
      }),
    }));
    if (!found) throw new Error("Step not found");
    await typedDb.learningPlans.update(id, { phases, status: statusAfterSteps(plan.status, phases), updatedAt: now });
  },

  /** Records which Learning Item a step was started as, or linked to. */
  async linkStep(id: string, stepId: string, learningItemId: string | undefined): Promise<void> {
    const plan = await typedDb.learningPlans.get(id);
    if (!plan || plan.deleted) throw new Error("Plan not found");
    const phases = plan.phases.map((phase) => ({
      ...phase,
      steps: phase.steps.map((step) => (step.id === stepId ? { ...step, learningItemId } : step)),
    }));
    await typedDb.learningPlans.update(id, { phases, updatedAt: Date.now() });
  },

  async setStatus(id: string, status: PlanStatus): Promise<void> {
    await typedDb.learningPlans.update(id, { status, updatedAt: Date.now() });
  },

  async softDelete(id: string): Promise<void> {
    const now = Date.now();
    await typedDb.learningPlans.update(id, { deleted: true, deletedAt: now, updatedAt: now });
  },
};
