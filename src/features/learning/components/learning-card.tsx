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
import { cn } from "@/lib/utils";
import {
  Award,
  BookOpen,
  Brain,
  Calendar,
  Code2,
  Dumbbell,
  FlaskConical,
  GraduationCap,
  Layers,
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
  bg: string;
  color: string;
  bar: string;
  barPartial: string;
  barEmpty: string;
}> = {
  course:                { icon: GraduationCap, bg: "bg-primary/10",      color: "text-primary",          bar: "bg-primary",        barPartial: "bg-primary/40",        barEmpty: "bg-primary/10" },
  book:                  { icon: BookOpen,      bg: "bg-violet-500/10",   color: "text-violet-500",       bar: "bg-violet-500",     barPartial: "bg-violet-500/40",     barEmpty: "bg-violet-500/10" },
  certification:         { icon: Award,         bg: "bg-amber-500/10",    color: "text-amber-500",        bar: "bg-amber-500",      barPartial: "bg-amber-500/40",      barEmpty: "bg-amber-500/10" },
  video:                 { icon: Play,          bg: "bg-rose-500/10",     color: "text-rose-500",         bar: "bg-rose-500",       barPartial: "bg-rose-500/40",       barEmpty: "bg-rose-500/10" },
  workshop:              { icon: Users,         bg: "bg-sky-500/10",      color: "text-sky-500",          bar: "bg-sky-500",        barPartial: "bg-sky-500/40",        barEmpty: "bg-sky-500/10" },
  "skill-practice":      { icon: Dumbbell,      bg: "bg-emerald-500/10",  color: "text-emerald-500",      bar: "bg-emerald-500",    barPartial: "bg-emerald-500/40",    barEmpty: "bg-emerald-500/10" },
  drill:                 { icon: Target,        bg: "bg-orange-500/10",   color: "text-orange-500",       bar: "bg-orange-500",     barPartial: "bg-orange-500/40",     barEmpty: "bg-orange-500/10" },
  project:               { icon: Code2,         bg: "bg-indigo-500/10",   color: "text-indigo-500",       bar: "bg-indigo-500",     barPartial: "bg-indigo-500/40",     barEmpty: "bg-indigo-500/10" },
  research:              { icon: FlaskConical,  bg: "bg-teal-500/10",     color: "text-teal-500",         bar: "bg-teal-500",       barPartial: "bg-teal-500/40",       barEmpty: "bg-teal-500/10" },
  "problem-solving":     { icon: Brain,         bg: "bg-red-500/10",      color: "text-red-500",          bar: "bg-red-500",        barPartial: "bg-red-500/40",        barEmpty: "bg-red-500/10" },
  "architecture-design": { icon: Layers,        bg: "bg-slate-500/10",    color: "text-slate-500",        bar: "bg-slate-500",      barPartial: "bg-slate-500/40",      barEmpty: "bg-slate-500/10" },
  custom:                { icon: Sparkles,      bg: "bg-muted",           color: "text-muted-foreground", bar: "bg-foreground/60",  barPartial: "bg-foreground/20",     barEmpty: "bg-muted" },
};

const FALLBACK_CONFIG = typeConfig.course;

export function LearningCard({ item, onEdit, onDelete }: LearningCardProps) {
  const [editLoading, setEditLoading] = useState(false);
  const pathname = usePathname();
  const isCompleted = ["completed", "passed", "watched", "read", "summarised", "mastered", "solved", "done", "attended"].includes(item.status);
  const displayDate = item.completedDate || item.startDate || item.createdAt;
  const config = typeConfig[item.type] ?? FALLBACK_CONFIG;
  const TypeIcon = config.icon;

  useEffect(() => {
    setEditLoading(false);
  }, [pathname]);

  const progress = (() => {
    if (item.type === "course" && item.totalHours) return Math.round((item.completedHours ?? 0) / item.totalHours * 100);
    if (item.type === "book" && item.totalPages) return Math.round((item.currentPage ?? 0) / item.totalPages * 100);
    if (item.type === "drill" && item.totalReps) return Math.round((item.completedReps ?? 0) / item.totalReps * 100);
    return isCompleted ? 100 : 0;
  })();

  const fullSegments = Math.floor(progress / 10);
  const hasPartial = progress % 10 > 0;

  const progressDetail = (() => {
    if (item.type === "course" && item.totalHours) return `${item.completedHours ?? 0}h / ${item.totalHours}h`;
    if (item.type === "book" && item.totalPages) return `Page ${item.currentPage ?? 0} of ${item.totalPages}`;
    if (item.type === "drill" && item.totalReps) return `${item.completedReps ?? 0} / ${item.totalReps} reps`;
    return null;
  })();

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Edit ${item.title}`}
      className={cn(
        "cursor-pointer transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        isCompleted && "opacity-70",
      )}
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
      <CardContent className="pt-5 flex flex-col gap-3">
        {/* Header: icon + type/platform | status badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", config.bg)}>
              <TypeIcon className={cn("size-4.5", config.color)} />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[11px] font-medium tracking-wide">
                {formatTypeName(item.type)}
              </span>
              <span className="text-[11px] text-muted-foreground truncate">
                {item.platform || "---"}
              </span>
            </div>
          </div>
          <div className="shrink-0 pt-0.5">
            <LearningStatusBadge item={item} />
          </div>
        </div>

        {/* Title */}
        <h3 className={cn("text-[15px] font-medium leading-snug", isCompleted && "line-through text-muted-foreground")}>
          {item.title}
        </h3>

        {/* Type-colored segmented progress bar */}
        <div className="space-y-2">
          <div className="flex gap-0.5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  i < fullSegments
                    ? config.bar
                    : hasPartial && i === fullSegments
                    ? config.barPartial
                    : config.barEmpty,
                )}
              />
            ))}
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-muted-foreground">{progressDetail ?? "Progress"}</span>
            <span className="font-medium">{progress}%</span>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-border" />

        {/* Footer */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground shrink-0">
              <Calendar className="size-3" />
              <span>{formatCardDate(displayDate)}</span>
            </div>
            {item.author && (
              <span className="text-[11px] text-muted-foreground truncate">· {item.author}</span>
            )}
          </div>
          <div className="flex gap-1.5 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="size-9 text-muted-foreground hover:text-foreground hover:bg-transparent!"
              onClick={(e) => { e.stopPropagation(); setEditLoading(true); onEdit(item); }}
              disabled={editLoading}
            >
              {editLoading
                ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                : <Pencil className="size-4" />}
              <span className="sr-only">Edit item</span>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                  onClick={(e) => e.stopPropagation()}
                  data-cy="learning-delete-trigger"
                >
                  <Trash2 className="size-4" />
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
