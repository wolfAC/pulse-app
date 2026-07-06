import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { LearningItem } from "@/features/learning/types";

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  // Common
  "not-started": { label: "Not Started", className: "bg-secondary text-secondary-foreground" },
  "in-progress": { label: "In Progress", className: "bg-info/20 text-info" },
  "completed": { label: "Completed", className: "bg-success/20 text-success" },
  "paused": { label: "Paused", className: "bg-warning/20 text-warning" },

  // Certification
  "planning": { label: "Planning", className: "bg-secondary text-secondary-foreground" },
  "studying": { label: "Studying", className: "bg-info/20 text-info" },
  "passed": { label: "Passed", className: "bg-success/20 text-success" },
  "failed": { label: "Failed", className: "bg-destructive/20 text-destructive" },

  // Video
  "to-watch": { label: "To Watch", className: "bg-secondary text-secondary-foreground" },
  "watching": { label: "Watching", className: "bg-info/20 text-info" },
  "watched": { label: "Watched", className: "bg-success/20 text-success" },

  // Workshop
  "planned": { label: "Planned", className: "bg-secondary text-secondary-foreground" },
  "attended": { label: "Attended", className: "bg-success/20 text-success" },
  "missed": { label: "Missed", className: "bg-destructive/20 text-destructive" },

  // Skill Practice
  "active": { label: "Active", className: "bg-info/20 text-info" },
  "dropped": { label: "Dropped", className: "bg-destructive/20 text-destructive" },

  // Drill
  "mastered": { label: "Mastered", className: "bg-success/20 text-success" },

  // Project
  "abandoned": { label: "Abandoned", className: "bg-destructive/20 text-destructive" },

  // Research
  "to-read": { label: "To Read", className: "bg-secondary text-secondary-foreground" },
  "reading": { label: "Reading", className: "bg-info/20 text-info" },
  "read": { label: "Read", className: "bg-success/20 text-success" },
  "summarised": { label: "Summarised", className: "bg-muted text-muted-foreground" },

  // Problem Solving
  "todo": { label: "To Do", className: "bg-secondary text-secondary-foreground" },
  "attempted": { label: "Attempted", className: "bg-info/20 text-info" },
  "solved": { label: "Solved", className: "bg-success/20 text-success" },
  "needs-review": { label: "Needs Review", className: "bg-warning/20 text-warning" },

  // Architecture
  "todo-arch": { label: "To Do", className: "bg-secondary text-secondary-foreground" },
  "in-progress-arch": { label: "In Progress", className: "bg-info/20 text-info" },
  "mastered-arch": { label: "Mastered", className: "bg-success/20 text-success" },

  // Custom
  "done": { label: "Done", className: "bg-success/20 text-success" },
};

export function LearningStatusBadge({ item }: { item: LearningItem }) {
  const config = STATUS_CONFIG[item.status] || { label: item.status, className: "bg-secondary text-secondary-foreground" };

  return (
    <Badge variant="secondary" className={cn("font-medium", config.className)}>
      {config.label}
    </Badge>
  );
}
