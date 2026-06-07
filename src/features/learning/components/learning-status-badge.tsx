import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { LearningItem } from "@/features/learning/types";

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  // Common
  "not-started": { label: "Not Started", className: "bg-secondary text-secondary-foreground" },
  "in-progress": { label: "In Progress", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  "completed": { label: "Completed", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  "paused": { label: "Paused", className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300" },

  // Certification
  "planning": { label: "Planning", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
  "studying": { label: "Studying", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  "passed": { label: "Passed", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  "failed": { label: "Failed", className: "bg-destructive/20 text-destructive" },

  // Video
  "to-watch": { label: "To Watch", className: "bg-secondary text-secondary-foreground" },
  "watching": { label: "Watching", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  "watched": { label: "Watched", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },

  // Workshop
  "planned": { label: "Planned", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
  "attended": { label: "Attended", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  "missed": { label: "Missed", className: "bg-destructive/20 text-destructive" },

  // Skill Practice
  "active": { label: "Active", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  "dropped": { label: "Dropped", className: "bg-destructive/20 text-destructive" },

  // Drill
  "mastered": { label: "Mastered", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },

  // Project
  "abandoned": { label: "Abandoned", className: "bg-destructive/20 text-destructive" },

  // Research
  "to-read": { label: "To Read", className: "bg-secondary text-secondary-foreground" },
  "reading": { label: "Reading", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  "read": { label: "Read", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  "summarised": { label: "Summarised", className: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" },

  // Problem Solving
  "todo": { label: "To Do", className: "bg-secondary text-secondary-foreground" },
  "attempted": { label: "Attempted", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  "solved": { label: "Solved", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  "needs-review": { label: "Needs Review", className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300" },

  // Architecture
  "todo-arch": { label: "To Do", className: "bg-secondary text-secondary-foreground" },
  "in-progress-arch": { label: "In Progress", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  "mastered-arch": { label: "Mastered", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },

  // Custom
  "done": { label: "Done", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
};

export function LearningStatusBadge({ item }: { item: LearningItem }) {
  const config = STATUS_CONFIG[item.status] || { label: item.status, className: "bg-secondary text-secondary-foreground" };

  return (
    <Badge variant="secondary" className={cn("font-medium", config.className)}>
      {config.label}
    </Badge>
  );
}
