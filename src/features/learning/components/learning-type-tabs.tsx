import * as React from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface LearningTypeTabsProps {
  value: string;
  onValueChange: (value: string) => void;
  counts: Record<string, number>;
}

const TABS = [
  { value: "all", label: "All" },
  { value: "course", label: "Courses" },
  { value: "book", label: "Books" },
  { value: "certification", label: "Certs" },
  { value: "video", label: "Videos" },
  { value: "workshop", label: "Workshops" },
  { value: "skill-practice", label: "Skills" },
  { value: "drill", label: "Drills" },
  { value: "project", label: "Projects" },
  { value: "research", label: "Research" },
  { value: "problem-solving", label: "Problems" },
  { value: "architecture-design", label: "Design" },
  { value: "custom", label: "Custom" },
];

export function LearningTypeTabs({ value, onValueChange, counts }: LearningTypeTabsProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2 snap-x">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onValueChange(tab.value)}
          className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap snap-align-start",
            value === tab.value
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-secondary-foreground hover:bg-accent"
          )}
        >
          {tab.label}
          {tab.value !== "all" && (
            <Badge variant="outline" className="px-1.5 py-0 text-current">
              {counts[tab.value] || 0}
            </Badge>
          )}
        </button>
      ))}
    </div>
  );
}
