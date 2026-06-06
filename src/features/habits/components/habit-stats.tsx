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
    <div className="grid grid-cols-2 gap-4">
      <Card className="p-3 flex flex-col items-center text-center gap-1">
        <Flame className="w-5 h-5 text-orange-500" />
        <span className="text-2xl font-bold">{streak}</span>
        <span className="text-xs text-muted-foreground">Current Streak</span>
      </Card>

      <Card className="p-3 flex flex-col items-center text-center gap-1">
        <Trophy className="w-5 h-5 text-yellow-500" />
        <span className="text-2xl font-bold">{longestStreak}</span>
        <span className="text-xs text-muted-foreground">Best Streak</span>
      </Card>

      <Card className="p-3 flex flex-col items-center text-center gap-1">
        <Target className="w-5 h-5 text-blue-500" />
        <span className="text-2xl font-bold">{totalCheckIns}</span>
        <span className="text-xs text-muted-foreground">Total Check-ins</span>
      </Card>

      <Card className="p-3 flex flex-col items-center text-center gap-1">
        <div className="w-5 h-5 rounded-full border-2 border-green-500 flex items-center justify-center text-[10px] font-bold text-green-500">
          %
        </div>
        <span className="text-2xl font-bold">{completionRate}%</span>
        <span className="text-xs text-muted-foreground">Completion Rate</span>
      </Card>
    </div>
  );
};
