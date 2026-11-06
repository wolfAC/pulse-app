import React from "react";
import { Card } from "@/components/ui/card";
import { Trophy, Target, Flame } from "lucide-react";

interface HabitStatsProps {
  streak: number;
  longestStreak: number;
  totalCheckIns: number;
  completionRate: number;
}

export const HabitStats: React.FC<HabitStatsProps> = ({
  streak,
  longestStreak,
  totalCheckIns,
  completionRate,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Card className="p-3 flex flex-col items-center text-center gap-1.5">
        <div className="icon-tile size-9 rounded-xl text-warning">
          <Flame className="size-4.5" aria-hidden="true" />
        </div>
        <span className="text-2xl font-semibold tracking-tight tabular-nums">{streak}</span>
        <span className="text-xs text-muted-foreground">Current Streak</span>
      </Card>

      <Card className="p-3 flex flex-col items-center text-center gap-1.5">
        <div className="icon-tile size-9 rounded-xl text-success">
          <Trophy className="size-4.5" aria-hidden="true" />
        </div>
        <span className="text-2xl font-semibold tracking-tight tabular-nums">{longestStreak}</span>
        <span className="text-xs text-muted-foreground">Best Streak</span>
      </Card>

      <Card className="p-3 flex flex-col items-center text-center gap-1.5">
        <div className="icon-tile size-9 rounded-xl text-info">
          <Target className="size-4.5" aria-hidden="true" />
        </div>
        <span className="text-2xl font-semibold tracking-tight tabular-nums">{totalCheckIns}</span>
        <span className="text-xs text-muted-foreground">Total Check-ins</span>
      </Card>

      <Card className="p-3 flex flex-col items-center text-center gap-1.5">
        <div className="icon-tile size-9 rounded-xl text-[11px] font-bold text-success" aria-hidden="true">
          %
        </div>
        <span className="text-2xl font-semibold tracking-tight tabular-nums">{completionRate}%</span>
        <span className="text-xs text-muted-foreground">Completion Rate</span>
      </Card>
    </div>
  );
};
