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
      variant={isCheckedIn ? "default" : "outline"}
      size="sm"
      onClick={isCheckedIn ? onUndo : onCheckIn}
      disabled={disabled}
      className={cn(
        "transition-all duration-200",
        isCheckedIn && "bg-green-600 hover:bg-green-700 text-white border-green-600"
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
