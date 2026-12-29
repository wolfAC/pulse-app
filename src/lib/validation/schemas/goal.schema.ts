import { toLocalDateKey } from "@/utils/date-key";
import { z } from "zod";

export const goalSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(100, "Title too long"),
  description: z.string().trim().max(1000, "Description too long").optional(),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["active", "completed", "abandoned"]).optional(),
  dueDate: z.string().optional(),
  context: z.enum(["work", "personal"]).optional(),
  createdAt: z.number().optional(),
  updatedAt: z.number().optional(),
});

export const savingsGoalSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(100, "Title too long"),
  targetAmount: z.number().positive("Target amount must be greater than zero"),
  currentAmount: z.number().min(0, "Amount cannot be negative"),
  deadline: z.string().refine((date) => {
    if (!date) return true;
    const today = toLocalDateKey(Date.now());
    return date >= today;
  }, "Deadline cannot be in the past"),
  createdAt: z.number().optional(),
  updatedAt: z.number().optional(),
});

export type Goal = z.infer<typeof goalSchema>;
export type SavingsGoal = z.infer<typeof savingsGoalSchema>;
