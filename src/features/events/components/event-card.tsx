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
import { capitalizeFirst } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowUp, Bell, Calendar, Clock, Trash2 } from "lucide-react";
import { parseISO } from "date-fns";
import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { EVENT_CATEGORIES, IMPACT_LEVEL_CONFIG } from "../constants";
import { formatClock, formatEventRange } from "../lib/event-utils";
import { Event } from "../types";

interface EventCardProps {
  event: Event;
  onEdit: (event: Event) => void;
  onDelete: (id: string) => void;
}

export const EventCard = React.memo(function EventCard({
  event,
  onEdit,
  onDelete,
}: EventCardProps) {
  const [editLoading, setEditLoading] = useState(false);
  const pathname = usePathname();
  const category = EVENT_CATEGORIES.find((c) => c.value === event.category);
  const startDate = parseISO(event.startDate);

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const impact = IMPACT_LEVEL_CONFIG[event.impactLevel];
  const isHighImpact = event.impactLevel >= 4;

  return (
    <Card className="card-tint group relative gap-0 overflow-hidden rounded-3xl py-0 transition-colors ease-ios hover:border-foreground/15">
      <CardContent className="p-4 flex gap-3">
        {/* ── Date column ── */}
        <div className="flex flex-col items-center pt-0.5 w-10 shrink-0">
          <p className="text-xs font-medium text-muted-foreground">
            {startDate.toLocaleDateString("en-US", { month: "short" })}
          </p>
          <p className="text-[28px] font-bold leading-none tracking-tight tabular-nums">
            {startDate.toLocaleDateString("en-US", { day: "numeric" })}
          </p>
          <div
            aria-hidden="true"
            className="mt-2 w-0.5 flex-1 rounded-full bg-linear-to-b from-(--ring-from) to-(--ring-to)"
          />
        </div>

        {/* ── Main content ── */}
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          {/* Row 1: title + delete */}
          <div className="flex items-start justify-between gap-2">
            <h4 className="min-w-0 text-base font-medium leading-snug tracking-tight">
              <button
                type="button"
                onClick={() => { setEditLoading(true); onEdit(event); }}
                disabled={editLoading}
                aria-label={`Edit ${event.title}`}
                data-cy="event-edit-trigger"
                className="cursor-pointer rounded-lg text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {capitalizeFirst(event.title)}
              </button>
            </h4>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mt-2 -mr-2 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/12!"
                  aria-label="Delete event"
                  data-cy="event-delete-trigger"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete event?</AlertDialogTitle>
                  <AlertDialogDescription>
                    &quot;{event.title}&quot; will be permanently deleted.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-row justify-end">
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => onDelete(event.id)}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          {/* Row 2: category + date range */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="neutral">{capitalizeFirst(category?.label || event.category)}</Badge>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="size-3 shrink-0" aria-hidden="true" />
              {formatEventRange(event.startDate, event.endDate)}
            </span>
            {event.startTime && (
              <span className="text-xs text-muted-foreground flex items-center gap-1" data-cy="event-card-time">
                <Clock className="size-3 shrink-0" aria-hidden="true" />
                {formatClock(event.startTime)}
              </span>
            )}
            {(event.reminders?.length ?? 0) > 0 && (
              <span
                className="text-xs text-muted-foreground flex items-center gap-1"
                data-cy="event-card-reminders"
                aria-label={`${event.reminders?.length} ${event.reminders?.length === 1 ? "reminder" : "reminders"}`}
              >
                <Bell className="size-3 shrink-0" aria-hidden="true" />
                {event.reminders?.length}
              </span>
            )}
          </div>

          {/* Row 3: description */}
          {event.description && (
            <p className="text-[13px] text-muted-foreground line-clamp-2 leading-relaxed">
              {capitalizeFirst(event.description)}
            </p>
          )}

          {/* Row 4: tags + impact */}
          <div className="flex items-center gap-1.5 flex-wrap mt-auto pt-0.5">
            {event.tags.slice(0, 2).map((tag) => (
              <Badge key={tag} variant="neutral" className="font-medium text-muted-foreground">
                {capitalizeFirst(tag)}
              </Badge>
            ))}
            {event.tags.length > 2 && (
              <Badge variant="neutral" className="font-medium text-muted-foreground">
                +{event.tags.length - 2}
              </Badge>
            )}
            <Badge variant={isHighImpact ? "soft" : event.impactLevel === 3 ? "info" : "neutral"} className="ml-auto">
              {isHighImpact && <ArrowUp aria-hidden="true" />}
              {impact.label} impact
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
