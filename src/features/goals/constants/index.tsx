import { CheckCircle2, Flag, Target, type LucideIcon } from "lucide-react";
import { Goal, Priority } from "../types";

export const priorityConfig: Record<
  Priority,
  { label: string; className: string }
> = {
  low: { label: "Low", className: "bg-muted text-muted-foreground" },
  medium: { label: "Medium", className: "bg-chart-3/20 text-chart-3" },
  high: { label: "High", className: "bg-destructive/20 text-destructive" },
};

export const statusIcons: Record<Goal["status"], LucideIcon> = {
  active: Target,
  completed: CheckCircle2,
  abandoned: Flag,
};
