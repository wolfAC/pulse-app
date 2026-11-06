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
import { Calendar, Pencil, Trash2 } from "lucide-react";
import { parseISO } from "date-fns";
import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { EVENT_CATEGORIES, IMPACT_LEVEL_CONFIG } from "../constants";
import { formatEventRange } from "../lib/event-utils";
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

  return (
    <Card className="group relative gap-0 overflow-hidden py-0 transition-colors ease-ios hover:border-foreground/15">
      <CardContent className="p-4 flex gap-3">
        {/* ── Date column ── */}
        <div className="flex flex-col items-center pt-0.5 w-10 shrink-0">
          <p className="text-[11px] font-medium text-muted-foreground">
            {startDate.toLocaleDateString("en-US", { month: "short" })}
          </p>
          <p className="text-2xl font-semibold leading-none tracking-tight tabular-nums">
            {startDate.toLocaleDateString("en-US", { day: "numeric" })}
          </p>
          <div className="mt-2 flex-1 w-px bg-border group-hover:bg-primary/30 transition-colors ease-ios" />
        </div>

        {/* ── Main content ── */}
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          {/* Row 1: title + actions */}
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-semibold text-sm leading-snug tracking-tight">{capitalizeFirst(event.title)}</h4>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06]!"
                onClick={() => { setEditLoading(true); onEdit(event); }}
                disabled={editLoading}
                data-cy="event-edit-trigger"
              >
                {editLoading
                  ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  : <Pencil className="size-3.5" aria-hidden="true" />}
                <span className="sr-only">Edit event</span>
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/12!"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">Delete event</span>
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
          </div>

          {/* Row 2: category + date range */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="text-[11px] px-2 py-0 h-5">
              {category?.label || event.category}
            </Badge>
            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Calendar className="size-3 shrink-0" aria-hidden="true" />
              {formatEventRange(event.startDate, event.endDate)}
            </span>
          </div>

          {/* Row 3: description */}
          {event.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
              {capitalizeFirst(event.description)}
            </p>
          )}

          {/* Row 4: tags + impact */}
          <div className="flex items-center gap-1.5 flex-wrap mt-auto pt-0.5">
            {event.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-full bg-foreground/[0.05] text-[11px] text-muted-foreground"
              >
                #{tag}
              </span>
            ))}
            <span
              className={`ml-auto text-[11px] font-medium px-2 py-0.5 rounded-full ${IMPACT_LEVEL_CONFIG[event.impactLevel].className}`}
            >
              Impact: {IMPACT_LEVEL_CONFIG[event.impactLevel].label}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
