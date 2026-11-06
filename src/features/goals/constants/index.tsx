import { Priority } from "../types";

export const priorityConfig: Record<
  Priority,
  { label: string; className: string }
> = {
  low: { label: "Low", className: "text-muted-foreground" },
  medium: { label: "Medium", className: "text-warning" },
  high: { label: "High", className: "text-destructive" },
};
