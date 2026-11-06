import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface LearningTypeTabsProps {
  value: string;
  onValueChange: (value: string) => void;
  counts: Record<string, number | { total: number; completed: number }>;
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

export function LearningTypeTabs({
  value,
  onValueChange,
  counts,
}: LearningTypeTabsProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2 snap-x">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onValueChange(tab.value)}
          className={cn(
            "pressable flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ease-ios whitespace-nowrap snap-align-start",
            value === tab.value
              ? "bg-primary text-primary-foreground"
              : "bg-foreground/[0.06] text-secondary-foreground hover:bg-foreground/[0.1]",
          )}
        >
          {tab.label}
          {tab.value !== "all" && (
            <Badge variant="outline" className="px-1.5 py-0 text-current tabular-nums">
              {(() => {
                const val = counts[tab.value];
                if (val && typeof val === "object") {
                  return (val as { total: number; completed: number }).total || 0;
                }
                return (val as number) || 0;
              })()}
            </Badge>
          )}
        </button>
      ))}
    </div>
  );
}
