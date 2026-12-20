"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { Ring } from "@/components/ui/ring";
import { ReviewCardProps } from "@/features/performance/types";
import { formatReviewDate } from "@/features/performance/utils";
import { cn, capitalizeFirst } from "@/lib/utils";
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  Lightbulb,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  metricLabels,
  periodLabels,
} from "../constants";

export function ReviewCard({ review, onEdit, onDelete }: ReviewCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const hasDetails =
    review.highlights.length > 0 ||
    review.blockers.length > 0 ||
    review.improvements.length > 0 ||
    Boolean(review.notes);

  const metricKeys = Object.keys(review.metrics) as Array<keyof typeof review.metrics>;
  let lowestKey: keyof typeof review.metrics | null = null;
  for (const key of metricKeys) {
    if (lowestKey === null || (review.metrics[key] ?? 0) < (review.metrics[lowestKey] ?? 0)) lowestKey = key;
  }

  return (
    <Card
      data-cy="review-card"
      className="card-tint relative overflow-hidden rounded-3xl transition-colors ease-ios hover:border-foreground/15"
    >
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardContent className="flex flex-col pt-4">
          {/* Header: title (edit) + delete */}
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-medium leading-snug tracking-tight">
                <button
                  type="button"
                  data-cy="review-edit-button"
                  aria-label={`Edit ${periodLabels[review.period]} review`}
                  onClick={() => { setEditLoading(true); onEdit(review); }}
                  disabled={editLoading}
                  className="cursor-pointer rounded-lg text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {periodLabels[review.period]} review
                </button>
              </h3>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground tabular-nums">
                {formatReviewDate(review.createdAt)}
              </p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  data-cy="review-delete-trigger"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
                  aria-label="Delete review"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete review?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This {periodLabels[review.period].toLowerCase()} review from{" "}
                    {formatReviewDate(review.createdAt)} will be permanently deleted.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-row justify-end">
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    data-cy="review-confirm-delete"
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => onDelete(review.id)}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          {/* Overall ring + lowest metric pill */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Ring
              value={review.overallScore}
              size={96}
              strokeWidth={10}
              label={`Overall score ${review.overallScore} out of 100`}
            >
              <b className="text-2xl font-medium tabular-nums">{review.overallScore}</b>
              <span className="text-xs text-muted-foreground">overall</span>
            </Ring>
            {lowestKey && (
              <Badge variant="warning">
                <AlertTriangle aria-hidden="true" />
                Lowest: {metricLabels[lowestKey]}
              </Badge>
            )}
          </div>

          {/* Metrics: one row each (name, bar, value) so long names fit */}
          <div className="mt-4 grid gap-3">
            {metricKeys.map((key) => {
              const value = review.metrics[key] ?? 0;
              return (
                <div
                  key={key}
                  className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2.5 text-[13px]"
                >
                  <span className="truncate text-muted-foreground">{metricLabels[key]}</span>
                  <Progress
                    value={value}
                    aria-label={`${metricLabels[key]} ${value} out of 100`}
                    className="h-2 [&>div]:bg-primary"
                  />
                  <span className="text-right font-medium tabular-nums">{value}</span>
                </div>
              );
            })}
          </div>

          {hasDetails && (
            <>
              <CollapsibleContent>
                <div className="mt-4 space-y-4 border-t border-border pt-4">
                  {review.highlights.length > 0 && (
                    <ReviewSection icon={Lightbulb} iconClassName="text-success" title="Highlights" items={review.highlights} />
                  )}
                  {review.blockers.length > 0 && (
                    <ReviewSection icon={AlertCircle} iconClassName="text-destructive" title="Blockers" items={review.blockers} />
                  )}
                  {review.improvements.length > 0 && (
                    <ReviewSection icon={TrendingUp} iconClassName="text-primary-emphasis" title="Areas for improvement" items={review.improvements} />
                  )}
                  {review.notes && (
                    <p className="text-[13px] leading-relaxed text-muted-foreground">{capitalizeFirst(review.notes)}</p>
                  )}
                </div>
              </CollapsibleContent>
              <CollapsibleTrigger asChild>
                <button
                  type="button"
                  className="mt-3 flex min-h-11 w-fit items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {isExpanded ? "Hide details" : "Show details"}
                  <ChevronDown
                    className={cn("size-3.5 transition-transform", isExpanded && "rotate-180")}
                    aria-hidden="true"
                  />
                </button>
              </CollapsibleTrigger>
            </>
          )}
        </CardContent>
      </Collapsible>
    </Card>
  );
}

function ReviewSection({
  icon: Icon,
  iconClassName,
  title,
  items,
}: {
  icon: React.ElementType;
  iconClassName: string;
  title: string;
  items: string[];
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[13px] font-semibold tracking-tight">
        <Icon className={cn("size-3.5", iconClassName)} aria-hidden="true" />
        {title}
      </div>
      <ul className="mt-1.5 space-y-1 pl-5">
        {items.map((item, idx) => (
          <li key={idx} className="list-disc text-[13px] text-muted-foreground marker:text-muted-foreground/50">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
