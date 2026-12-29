"use client";

import { useEffect } from "react";
import { toast } from "@/hooks/use-toast";
import { Segments } from "@/components/ui/segments";

type Context = "work" | "personal";

interface ContextPickerProps {
  value?: Context;
  onChange: (value: Context) => void;
  /**
   * The profile switcher is on Work or Personal: the form takes that context and the
   * toggle is locked. Tapping it explains why. Leave it out (profile "All") to let the user choose.
   */
  lockedTo?: Context;
  className?: string;
}

const OPTIONS = [
  { value: "personal", label: "Personal" },
  { value: "work", label: "Work" },
] as const;

/**
 * Work / Personal as one compact segmented toggle (same shape as the Priority
 * toggle on the goal form). 
 */
export function ContextPicker({ value: valueProp, onChange, lockedTo, className }: ContextPickerProps) {
  const value = lockedTo ?? valueProp;

  // Follow the profile: a locked picker always carries the profile's context into the form.
  useEffect(() => {
    if (lockedTo && valueProp !== lockedTo) onChange(lockedTo);
  }, [lockedTo, valueProp, onChange]);

  const handleClick = (option: Context) => {
    if (!lockedTo) return onChange(option);
    if (option === lockedTo) return;
    toast({
      title: `Context is set to ${lockedTo === "work" ? "Work" : "Personal"}`,
      description: "It follows your profile. Switch the profile to All to choose a different one.",
    });
  };

  return (
    <div data-locked={lockedTo ? "true" : undefined} className={className}>
      <Segments label="Context" value={value} onValueChange={handleClick} options={OPTIONS} className={lockedTo && "opacity-70"} />
    </div>
  );
}
