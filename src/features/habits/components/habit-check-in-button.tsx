import React from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HabitCheckInButtonProps {
  isCheckedIn: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
  disabled?: boolean;
  isPending?: boolean;
}

export const HabitCheckInButton: React.FC<HabitCheckInButtonProps> = ({
  isCheckedIn,
  onCheckIn,
  onUndo,
  disabled,
  isPending,
}) => {
  return (
    <Button
      variant={isCheckedIn ? "outline" : "outline"}
      size="sm"
      onClick={isCheckedIn ? onUndo : onCheckIn}
      disabled={disabled || isPending}
      data-cy="habit-checkin-button"
      className={cn(
        "min-h-11 min-w-24 rounded-xl sm:min-h-8",
        isCheckedIn &&
          "border-success/40 bg-success/12 text-success hover:bg-success/18 hover:text-success dark:bg-success/12 dark:hover:bg-success/18 dark:hover:text-success"
      )}
    >
      {isPending ? (
        <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : isCheckedIn ? (
        <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
      ) : null}
      {isCheckedIn ? "Done" : "Check In"}
    </Button>
  );
};
