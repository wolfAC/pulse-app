import React from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HabitCheckInButtonProps {
  isCheckedIn: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
  disabled?: boolean;
}

export const HabitCheckInButton: React.FC<HabitCheckInButtonProps> = ({
  isCheckedIn,
  onCheckIn,
  onUndo,
  disabled,
}) => {
  return (
    <Button
      variant={isCheckedIn ? "outline" : "outline"}
      size="sm"
      onClick={isCheckedIn ? onUndo : onCheckIn}
      disabled={disabled}
      data-cy="habit-checkin-button"
      className={cn(
        "transition-all duration-200",
        isCheckedIn && "bg-green-100/60 dark:bg-green-900/30 border-green-400/50 text-green-800 dark:text-green-300 dark:hover:bg-green-900/50"
      )}
    >
      {isCheckedIn ? (
        <><Check className="w-4 h-4 mr-2" /> Done</>
      ) : (
        "Check In"
      )}
    </Button>
  );
};
