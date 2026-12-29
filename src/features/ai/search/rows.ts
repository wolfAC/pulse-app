import type { HealthEntry, HealthWorkout, Review } from "@/db/types";

import type { HealthRow } from "./health";
import type { ReviewRow } from "./performance";

const dayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** One row per metric and day, the latest entry, as the Health screen shows it. Every workout is a row. */
export function buildHealthRows(entries: readonly HealthEntry[], workouts: readonly HealthWorkout[]): HealthRow[] {
  const latest = new Map<string, HealthEntry>();
  for (const e of entries) {
    if (e.deleted || !Number.isFinite(e.value)) continue;
    const key = `${e.type} ${dayOf(e.createdAt)}`;
    const kept = latest.get(key);
    if (!kept || e.createdAt > kept.createdAt) latest.set(key, e);
  }
  return [
    ...[...latest.values()].map((e) => ({ date: dayOf(e.createdAt), kind: e.type as string, value: e.value, unit: e.unit })),
    ...workouts
      .filter((w) => !w.deleted)
      .map((w) => ({ date: dayOf(w.createdAt), kind: "workout", value: w.duration || 0, unit: "minutes", workout: { type: w.type as string, name: w.name, calories: w.caloriesBurned || 0 } })),
  ];
}

export const buildReviewRows = (reviews: readonly Review[]): ReviewRow[] =>
  reviews
    .filter((r) => !r.deleted)
    .map((r) => ({
      date: dayOf(r.createdAt),
      score: r.overallScore,
      metrics: { ...r.metrics } as Record<string, number>,
      highlights: r.highlights ?? [],
      blockers: r.blockers ?? [],
      improvements: r.improvements ?? [],
      notes: r.notes,
    }));
