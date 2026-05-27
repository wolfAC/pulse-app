import { CheckCircle2, Flag, Target } from "lucide-react";
import { Priority } from "../types";

export const priorityConfig: Record<
  Priority,
  { label: string; className: string }
> = {
  low: { label: "Low", className: "bg-muted text-muted-foreground" },
  medium: { label: "Medium", className: "bg-chart-3/20 text-chart-3" },
  high: { label: "High", className: "bg-destructive/20 text-destructive" },
};

export const statusIcons = {
  active: Target,
  completed: CheckCircle2,
  paused: Flag,
};
