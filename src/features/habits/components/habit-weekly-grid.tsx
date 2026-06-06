import React from "react";
import { HabitCheckIn } from "../types";
import { cn } from "@/lib/utils";

interface HabitWeeklyGridProps {
  checkIns: HabitCheckIn[];
}

export const HabitWeeklyGrid: React.FC<HabitWeeklyGridProps> = ({ checkIns }) => {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Calculate dates for the last 7 days
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  });

  const checkInDates = new Set(checkIns.map(c => c.date));

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex justify-between items-center">
        {days.map((day, i) => (
          <div key={day} className="flex flex-col items-center gap-1">
            <span className="text-[10px] text-muted-foreground font-medium">{day}</span>
            <div
              className={cn(
                "w-3 h-3 rounded-full transition-colors",
                checkInDates.has(last7Days[i])
                  ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"
                  : "bg-muted"
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
};
