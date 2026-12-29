import { Stat } from "@/components/ui/plate-parts";

interface HabitStatsProps {
  streak: number;
  longestStreak: number;
  totalCheckIns: number;
  completionRate: number;
}

export function HabitStats({ streak, longestStreak, totalCheckIns, completionRate }: HabitStatsProps) {
  return (
    <div className="pb-2">
      <Stat label="Days in a row" sub={`${longestStreak} at best`} value={streak} />
      <Stat label="Kept so far" sub={`${totalCheckIns} times`} value={`${completionRate}%`} level={completionRate / 100} />
    </div>
  );
}
