import { useState } from "react";
import { habitsRepo } from "@/repositories/habitsRepo";

export function useHabitCheckIn() {
  const [isPending, setIsPending] = useState(false);

  const checkIn = async (habitId: string, date: number, note?: string) => {
    setIsPending(true);
    try {
      await habitsRepo.checkIn(habitId, date, note);
    } finally {
      setIsPending(false);
    }
  };

  const undoCheckIn = async (habitId: string, date: number) => {
    setIsPending(true);
    try {
      await habitsRepo.undoCheckIn(habitId, date);
    } finally {
      setIsPending(false);
    }
  };

  return {
    checkIn,
    undoCheckIn,
    isPending,
  };
}
