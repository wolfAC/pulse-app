import { Repeat2 } from "lucide-react";

import { Row, Tick } from "@/components/ui/plate-parts";
import { capitalizeFirst } from "@/lib/utils";
import { Habit } from "../types";

interface HabitRowProps {
  habit: Habit;
  isCheckedInToday: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
  onEdit: () => void;
  isCheckInPending?: boolean;
}

export function HabitRow({ habit, isCheckedInToday, onCheckIn, onUndo, onEdit, isCheckInPending = false }: HabitRowProps) {
  const name = capitalizeFirst(habit.name);
  return (
    <Row
      data-cy="habit-row"
      icon={Repeat2}
      title={name}
      done={isCheckedInToday}
      sub={<span data-cy="habit-streak">{habit.streak > 0 ? `${habit.streak} ${habit.streak === 1 ? "day" : "days"} in a row` : "Not started yet"}</span>}
      onOpen={onEdit}
      openLabel={`Edit ${name}`}
      openCy="habit-edit-trigger"
      end={
        !habit.isArchived && (
          <Tick
            checked={isCheckedInToday}
            onClick={isCheckedInToday ? onUndo : onCheckIn}
            disabled={isCheckInPending}
            aria-label={`${name}, done today`}
            data-cy="habit-checkin-button"
          />
        )
      }
    />
  );
}
