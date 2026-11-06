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
import { cn, capitalizeFirst } from "@/lib/utils";
import {
  Award,
  BookOpen,
  Brain,
  Code2,
  Dumbbell,
  FlaskConical,
  GraduationCap,
  Handshake,
  Layers,
  Mic,
  Newspaper,
  Pencil,
  Play,
  Sparkles,
  Target,
  Trash2,
  Users,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LearningItem } from "@/features/learning/types";
import { isLearningCompleted } from "@/features/learning/constants";
import { LearningStatusBadge } from "./learning-status-badge";

export interface LearningCardProps {
  item: LearningItem;
  onEdit: (item: LearningItem) => void;
  onDelete: (id: string) => void;
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function formatCardDate(dateStr: string | number): string {
  const d = new Date(dateStr);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatTypeName(type: string): string {
  return type.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

const typeConfig: Record<string, {
  icon: React.ElementType;
  color: string;
}> = {
  course:                { icon: GraduationCap, color: "text-chart-1" },
  book:                  { icon: BookOpen,      color: "text-chart-4" },
  certification:         { icon: Award,         color: "text-chart-3" },
  video:                 { icon: Play,          color: "text-chart-5" },
  workshop:              { icon: Users,         color: "text-info" },
  "skill-practice":      { icon: Dumbbell,      color: "text-chart-2" },
  drill:                 { icon: Target,        color: "text-warning" },
  project:               { icon: Code2,         color: "text-primary" },
  research:              { icon: FlaskConical,  color: "text-success" },
  "problem-solving":     { icon: Brain,         color: "text-destructive" },
  "architecture-design": { icon: Layers,        color: "text-muted-foreground" },
  podcast:               { icon: Mic,           color: "text-chart-4" },
  article:               { icon: Newspaper,     color: "text-info" },
  mentoring:             { icon: Handshake,     color: "text-chart-2" },
  custom:                { icon: Sparkles,      color: "text-muted-foreground" },
};

const FALLBACK_CONFIG = typeConfig.course;

export function LearningCard({ item, onEdit, onDelete }: LearningCardProps) {
  const [editLoading, setEditLoading] = useState(false);
  const pathname = usePathname();
  const isCompleted = isLearningCompleted(item.status);
  const displayDate = item.completedDate || item.startDate || item.createdAt;
  const config = typeConfig[item.type] ?? FALLBACK_CONFIG;
  const TypeIcon = config.icon;
  const source = item.platform || item.source || item.organiser;

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const progress = (() => {
    if (item.type === "course" && item.totalHours) return Math.round((item.completedHours ?? 0) / item.totalHours * 100);
    if (item.type === "book" && item.totalPages) return Math.round((item.currentPage ?? 0) / item.totalPages * 100);
    if (item.type === "drill" && item.totalReps) return Math.round((item.completedReps ?? 0) / item.totalReps * 100);
    if (item.type === "podcast" && item.durationMins) return Math.min(100, Math.round((item.watchedMins ?? 0) / item.durationMins * 100));
    return isCompleted ? 100 : 0;
  })();

  const progressDetail = (() => {
    if (item.type === "course" && item.totalHours) return `${item.completedHours ?? 0}h / ${item.totalHours}h`;
    if (item.type === "book" && item.totalPages) return `Page ${item.currentPage ?? 0} of ${item.totalPages}`;
    if (item.type === "drill" && item.totalReps) return `${item.completedReps ?? 0} / ${item.totalReps} reps`;
    if (item.type === "podcast" && item.durationMins) return `${item.watchedMins ?? 0} / ${item.durationMins} mins`;
    if (item.type === "mentoring" && item.totalSessions) return `${item.totalSessions} sessions`;
    return null;
  })();

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Edit ${item.title}`}
      className="pressable cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      onClick={() => { setEditLoading(true); onEdit(item); }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setEditLoading(true);
          onEdit(item);
        }
      }}
    >
      <CardContent className="flex flex-col pt-4">
        {/* Title + progress % */}
        <div className="flex items-baseline gap-3">
          <h3
            className={cn(
              "min-w-0 flex-1 text-[0.9375rem] font-semibold tracking-tight leading-snug",
              isCompleted && "text-foreground/75",
            )}
          >
            {capitalizeFirst(item.title)}
          </h3>
          <span className="shrink-0 text-[0.9375rem] font-semibold tabular-nums">
            {progress}%
          </span>
        </div>

        {/* Type (icon carries the type colour) · platform · author */}
        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
          <TypeIcon className={cn("size-3.5 shrink-0", config.color)} aria-hidden="true" />
          <span className="shrink-0">{formatTypeName(item.type)}</span>
          {source && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{source}</span>
            </>
          )}
          {item.author && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{item.author}</span>
            </>
          )}
        </div>

        <div
          role="progressbar"
          aria-label="Learning progress"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-500",
              isCompleted ? "bg-success" : "bg-primary",
            )}
            style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
          />
        </div>

        {/* Meta: status · progress detail or date, then actions */}
        <div className="mt-3.5 flex items-center gap-2 text-[11.5px] text-muted-foreground">
          <LearningStatusBadge item={item} />
          <span aria-hidden="true" className="size-0.5 shrink-0 rounded-full bg-muted-foreground/60" />
          <span className="truncate tabular-nums">
            {progressDetail ?? formatCardDate(displayDate)}
          </span>
          <div className="ml-auto flex shrink-0 gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06]!"
              onClick={(e) => { e.stopPropagation(); setEditLoading(true); onEdit(item); }}
              disabled={editLoading}
            >
              {editLoading
                ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                : <Pencil className="size-3.5" />}
              <span className="sr-only">Edit item</span>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
                  onClick={(e) => e.stopPropagation()}
                  data-cy="learning-delete-trigger"
                >
                  <Trash2 className="size-3.5" />
                  <span className="sr-only">Delete item</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete item?</AlertDialogTitle>
                  <AlertDialogDescription>
                    &quot;{item.title}&quot; will be permanently deleted.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-row justify-end">
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
                    data-cy="learning-confirm-delete"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
