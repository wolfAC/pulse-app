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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { ReviewCardProps } from "@/features/performance/types";
import { formatReviewDate } from "@/features/performance/utils";
import { cn, capitalizeFirst } from "@/lib/utils";
import {
  AlertCircle,
  ChevronDown,
  Lightbulb,
  Pencil,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { RadialScore } from "./radial-score";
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

  return (
    <Card
      data-cy="review-card"
      className="relative overflow-hidden transition-colors ease-ios hover:border-foreground/15"
    >
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardContent className="flex flex-col pt-4">
          {/* Header: score ring, period + date, actions */}
          <div className="flex items-center gap-3">
            <RadialScore score={review.overallScore} size="sm" />
            <div className="min-w-0 flex-1">
              <h3 className="text-[0.9375rem] font-semibold tracking-tight leading-snug">
                {periodLabels[review.period]} review
              </h3>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground tabular-nums">
                {formatReviewDate(review.createdAt)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                data-cy="review-edit-button"
                variant="ghost"
                size="icon"
                className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06]!"
                onClick={() => { setEditLoading(true); onEdit(review); }}
                disabled={editLoading}
              >
                {editLoading
                  ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  : <Pencil className="size-3.5" aria-hidden="true" />}
                <span className="sr-only">Edit review</span>
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    data-cy="review-delete-trigger"
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">Delete review</span>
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
          </div>

          {/* Metrics: one row each (name, bar, value) so long names fit */}
          <div className="mt-4 grid gap-2.5">
            {(Object.keys(review.metrics) as Array<keyof typeof review.metrics>).map((key) => {
              const value = review.metrics[key];
              return (
                <div
                  key={key}
                  className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2.5 text-[13px]"
                >
                  <span className="truncate text-muted-foreground">{metricLabels[key]}</span>
                  <Progress value={value} className="h-1.5 [&>div]:bg-primary" />
                  <span className="text-right font-medium tabular-nums">{value}%</span>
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
                  className="mt-3 flex w-fit items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
