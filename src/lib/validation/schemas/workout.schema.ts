import { z } from "zod";
import { WorkoutType } from "@/features/health/types";

export const workoutSchema = z.object({
  type: z.nativeEnum(WorkoutType),
  name: z.string().trim().min(1, "Workout name is required").max(100, "Name too long"),
  duration: z.number().positive("Duration must be greater than zero"),
  caloriesBurned: z.number().min(0, "Calories cannot be negative"),
  distance: z.number().min(0, "Distance cannot be negative").optional(),
  notes: z.string().trim().max(1000, "Notes too long").optional(),
  createdAt: z.string().datetime().optional(),
});

export type Workout = z.infer<typeof workoutSchema>;
