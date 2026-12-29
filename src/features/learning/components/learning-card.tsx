import { Level, Row } from "@/components/ui/plate-parts";
import { isLearningCompleted } from "@/features/learning/constants";
import type { LearningItem } from "@/features/learning/types";
import { capitalizeFirst } from "@/lib/utils";
import { statusLabel, TYPES } from "./learning-types";

/** "22 January", with the year when it is another one. */
export function learningDate(time: number): string {
  const d = new Date(time);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

/** The two numbers an item is measured by, where it has them. */
export function measure(item: LearningItem): { done: number; total: number; text: string } | null {
  const of = (done = 0, total: number, text: string) => ({ done, total, text });
  if (item.type === "course" && item.totalHours) return of(item.completedHours, item.totalHours, `${item.completedHours ?? 0} of ${item.totalHours} hours`);
  if (item.type === "book" && item.totalPages) return of(item.currentPage, item.totalPages, `Page ${item.currentPage ?? 0} of ${item.totalPages}`);
  if (item.type === "drill" && item.totalReps) return of(item.completedReps, item.totalReps, `${item.completedReps ?? 0} of ${item.totalReps} reps`);
  if (item.type === "podcast" && item.durationMins) return of(item.watchedMins, item.durationMins, `${item.watchedMins ?? 0} of ${item.durationMins} mins`);
  return null;
}

/** 0 to 100, or null for an item with nothing to measure. */
export function percent(item: LearningItem): number | null {
  const m = measure(item);
  if (m) return Math.max(0, Math.min(100, Math.round((m.done / m.total) * 100)));
  return isLearningCompleted(item.status) ? 100 : null;
}

function subLine(item: LearningItem): string {
  if (isLearningCompleted(item.status) && item.completedDate) return `Finished on ${learningDate(item.completedDate)}`;
  const detail =
    measure(item)?.text ??
    (item.type === "certification" && item.examDate && !isLearningCompleted(item.status) ? `Exam on ${learningDate(item.examDate)}` : null) ??
    (item.type === "mentoring" && item.totalSessions ? `${item.totalSessions} sessions` : null) ??
    statusLabel(item.status);
  return [detail, item.platform || item.source || item.organiser, item.author].filter(Boolean).join(", ");
}

export function LearningRow({ item, onEdit }: { item: LearningItem; onEdit: () => void }) {
  const title = capitalizeFirst(item.title);
  const config = TYPES[item.type] ?? TYPES.course;
  const type = (item.type === "custom" && item.customTypeName) || config.label;
  const progress = percent(item);
  return (
    <Row
      data-cy="learning-card"
      icon={config.icon}
      title={<span data-cy="learning-title">{title}</span>}
      sub={<span className="line-clamp-1">{subLine(item)}</span>}
      value={progress === null ? <span className="text-[0.9375rem] font-normal tracking-normal text-muted-foreground">{type}</span> : `${progress}%`}
      valueSub={progress === null ? undefined : type}
      onOpen={onEdit}
      openLabel={`Edit ${title}`}
    >
      {progress !== null && <Level value={progress / 100} label="Learning progress" className="mt-2.5 basis-full" />}
    </Row>
  );
}
