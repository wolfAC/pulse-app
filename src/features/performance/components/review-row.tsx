import { Award } from "lucide-react";

import { Row } from "@/components/ui/plate-parts";
import { capitalizeFirst } from "@/lib/utils";
import { metricLabels, periodLabels } from "../constants";
import type { Review, ReviewMetrics } from "../types";

/** "Monday, 28 December" or "December", with the year when it is not this one. */
export function reviewTitle({ createdAt, period }: Review) {
  const d = new Date(createdAt);
  const year = d.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  const date = d.toLocaleDateString("en-GB", period === "monthly" ? { month: "long", year } : { day: "numeric", month: "long", year });
  return period === "monthly" ? date : `${d.toLocaleDateString("en-GB", { weekday: "long" })}, ${date}`;
}

function lowest(metrics: ReviewMetrics) {
  const [key] = (Object.keys(metrics) as (keyof ReviewMetrics)[]).sort((a, b) => (metrics[a] ?? 0) - (metrics[b] ?? 0));
  return key && `Lowest: ${metricLabels[key].toLowerCase()} ${metrics[key]}`;
}

export function ReviewRow({ review, onOpen }: { review: Review; onOpen: () => void }) {
  const first = review.highlights?.[0] ?? review.notes ?? review.blockers?.[0];
  return (
    <Row
      data-cy="review-card"
      icon={Award}
      title={reviewTitle(review)}
      sub={first ? capitalizeFirst(first) : lowest(review.metrics)}
      value={Math.round(review.overallScore)}
      level={review.overallScore / 100}
      onOpen={onOpen}
      openLabel={`Edit ${periodLabels[review.period]} review, ${reviewTitle(review)}`}
      openCy="review-edit-button"
    />
  );
}
