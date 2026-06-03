import { z } from "zod";
import { HealthMetricType, WorkoutType } from "@/features/health/types";

export const healthEntrySchema = z.object({
  type: z.nativeEnum(HealthMetricType),
  value: z.string().trim().min(1, "Value is required"),
  unit: z.string().optional(),
  date: z.string().min(1, "Date is required"),
  createdAt: z.string().datetime().optional(),
});

export const workoutSchema = z.object({
  type: z.nativeEnum(WorkoutType),
  name: z.string().trim().min(1, "Workout name is required").max(100, "Name too long"),
  duration: z.coerce.number().positive("Duration must be greater than zero"),
  caloriesBurned: z.coerce.number().min(0, "Calories cannot be negative"),
  distance: z.coerce.number().min(0, "Distance cannot be negative").optional(),
  notes: z.string().trim().max(1000, "Notes too long").optional(),
  date: z.string().min(1, "Date is required"),
  createdAt: z.string().datetime().optional(),
});

// Combined form schema for the dialog - flat object for react-hook-form compatibility
export const healthFormSchema = z.object({
  tab: z.enum(["metric", "workout", "medicine"]),
  date: z.string().optional(),
  metricType: z.nativeEnum(HealthMetricType).optional(),
  metricValue: z.string().optional(),
  workoutType: z.nativeEnum(WorkoutType).optional(),
  workoutName: z.string().optional(),
  workoutDuration: z.string().optional(),
  workoutCalories: z.string().optional(),
  workoutDistance: z.string().optional(),
  medName: z.string().optional(),
  medDose: z.string().optional(),
  medUnit: z.string().optional(),
  medFrequency: z.enum(["daily", "twice_daily", "weekly"]).optional(),
  notes: z.string().optional(),
});

export const healthUnionSchema = z.discriminatedUnion("tab", [
  z.object({
    tab: z.literal("metric"),
    date: z.string().min(1, "Date is required"),
    metricType: z.nativeEnum(HealthMetricType),
    metricValue: z.string().trim().min(1, "Value is required"),
    notes: z.string().optional(),
  }),
  z.object({
    tab: z.literal("workout"),
    date: z.string().min(1, "Date is required"),
    workoutType: z.nativeEnum(WorkoutType),
    workoutName: z.string().trim().min(1, "Workout name is required"),
    workoutDuration: z.string().trim().min(1, "Duration is required"),
    workoutCalories: z.string().trim().min(1, "Calories are required"),
    workoutDistance: z.string().optional(),
    notes: z.string().optional(),
  }),
  z.object({
    tab: z.literal("medicine"),
    medName: z.string().trim().min(1, "Medicine name is required"),
    medDose: z.string().trim().min(1, "Dosage is required"),
    medUnit: z.string().trim().min(1, "Unit is required"),
    medFrequency: z.enum(["daily", "twice_daily", "weekly"]),
    notes: z.string().optional(),
  }),
]);

export type HealthEntry = z.infer<typeof healthEntrySchema>;
export type Workout = z.infer<typeof workoutSchema>;
export type HealthFormValues = z.infer<typeof healthFormSchema>;
export type HealthFormUnionValues = z.infer<typeof healthUnionSchema>;
