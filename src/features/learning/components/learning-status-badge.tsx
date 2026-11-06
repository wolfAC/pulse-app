import { cn } from "@/lib/utils";
import { LearningItem } from "@/features/learning/types";

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  // Common
  "not-started": { label: "Not Started", className: "text-muted-foreground" },
  "in-progress": { label: "In Progress", className: "text-info" },
  "completed": { label: "Completed", className: "text-success" },
  "paused": { label: "Paused", className: "text-warning" },

  // Certification
  "planning": { label: "Planning", className: "text-muted-foreground" },
  "studying": { label: "Studying", className: "text-info" },
  "passed": { label: "Passed", className: "text-success" },
  "failed": { label: "Failed", className: "text-destructive" },

  // Video
  "to-watch": { label: "To Watch", className: "text-muted-foreground" },
  "watching": { label: "Watching", className: "text-info" },
  "watched": { label: "Watched", className: "text-success" },

  // Workshop
  "planned": { label: "Planned", className: "text-muted-foreground" },
  "attended": { label: "Attended", className: "text-success" },
  "missed": { label: "Missed", className: "text-destructive" },

  // Skill Practice
  "active": { label: "Active", className: "text-info" },
  "dropped": { label: "Dropped", className: "text-destructive" },

  // Drill
  "mastered": { label: "Mastered", className: "text-success" },

  // Project
  "abandoned": { label: "Abandoned", className: "text-destructive" },

  // Research
  "to-read": { label: "To Read", className: "text-muted-foreground" },
  "reading": { label: "Reading", className: "text-info" },
  "read": { label: "Read", className: "text-success" },
  "summarised": { label: "Summarised", className: "text-muted-foreground" },

  // Problem Solving
  "todo": { label: "To Do", className: "text-muted-foreground" },
  "attempted": { label: "Attempted", className: "text-info" },
  "solved": { label: "Solved", className: "text-success" },
  "needs-review": { label: "Needs Review", className: "text-warning" },

  // Architecture
  "todo-arch": { label: "To Do", className: "text-muted-foreground" },
  "in-progress-arch": { label: "In Progress", className: "text-info" },
  "mastered-arch": { label: "Mastered", className: "text-success" },

  // Custom
  "done": { label: "Done", className: "text-success" },

  // Podcast / Mentoring
  "to-listen": { label: "To Listen", className: "text-muted-foreground" },
  "listening": { label: "Listening", className: "text-info" },
  "listened": { label: "Listened", className: "text-success" },
  "ongoing": { label: "Ongoing", className: "text-info" },
};

export function LearningStatusBadge({ item }: { item: LearningItem }) {
  const config = STATUS_CONFIG[item.status] || { label: item.status, className: "text-muted-foreground" };

  // Quiet status: a coloured dot + label, no tinted pill.
  return (
    <span className={cn("flex items-center gap-1.5 font-medium", config.className)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {config.label}
    </span>
  );
}
