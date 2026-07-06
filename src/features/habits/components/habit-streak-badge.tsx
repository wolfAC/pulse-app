import React from "react";
import { Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface HabitStreakBadgeProps {
  streak: number;
}

export const HabitStreakBadge: React.FC<HabitStreakBadgeProps> = ({ streak }) => {
  return (
    <Badge
      variant="secondary"
      className="gap-1 px-2 py-0.5 bg-warning/15 text-warning border-transparent"
    >
      <Flame className="w-3 h-3 text-warning" />
      <span className="text-xs font-medium">{streak} day streak</span>
    </Badge>
  );
};
