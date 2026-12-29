import type { Medicine } from "@/features/health/types";
import {
  Bike,
  CircleEllipsis,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Moon,
  PersonStanding,
  Scale,
  Waves,
  Zap,
} from "lucide-react";

export const METRICS = [
  {
    key: "sleep",
    color: "var(--chart-1)",
    gradientId: "colorSleep",
    label: "Sleep",
    formatter: (v: number) => `${v}h`,
  },
  {
    key: "steps",
    color: "var(--chart-2)",
    gradientId: "colorSteps",
    label: "Steps",
    formatter: (v: number) => `${(v / 1000).toFixed(1)}k`,
  },
  {
    key: "calories",
    color: "var(--chart-3)",
    gradientId: "colorCalories",
    label: "Calories",
    formatter: (v: number) => `${v} kcal`,
  },
  {
    key: "water",
    color: "var(--info)",
    gradientId: "colorWater",
    label: "Water",
    formatter: (v: number) => `${v}L`,
  },
] as const;

export const FREQUENCY_LABELS: Record<Medicine["frequency"], string> = {
  daily: "Once daily",
  twice_daily: "Twice daily",
  weekly: "Weekly",
};

export const UNITS = ["mg", "ml", "tablet", "capsule", "drop", "g", "mcg"];

export const FREQUENCIES: { value: Medicine["frequency"]; label: string }[] = [
  { value: "daily", label: "Once daily" },
  { value: "twice_daily", label: "Twice daily" },
  { value: "weekly", label: "Weekly" },
];

export const metricTypes = [
  {
    type: "sleep",
    icon: Moon,
    label: "Sleep",
    unit: "hours",
    placeholder: "7.5",
    color: "text-chart-1",
  },
  {
    type: "steps",
    icon: Footprints,
    label: "Steps",
    unit: "steps",
    placeholder: "10000",
    color: "text-chart-2",
  },
  {
    type: "water",
    icon: Droplets,
    label: "Water",
    unit: "L",
    placeholder: "2.5",
    color: "text-info",
  },
  {
    type: "weight",
    icon: Scale,
    label: "Weight",
    unit: "kg",
    placeholder: "70",
    color: "text-chart-4",
  },
  {
    type: "heart_rate",
    icon: Heart,
    label: "Heart Rate",
    unit: "bpm",
    placeholder: "72",
    color: "text-chart-5",
  },
  {
    type: "calories",
    icon: Flame,
    label: "Calories",
    unit: "kcal",
    placeholder: "2000",
    color: "text-chart-3",
  },
] as const;

export const workoutTypes = [
  { type: "running", icon: Footprints, label: "Running" },
  { type: "cycling", icon: Bike, label: "Cycling" },
  { type: "swimming", icon: Waves, label: "Swimming" },
  { type: "strength", icon: Dumbbell, label: "Strength" },
  { type: "yoga", icon: PersonStanding, label: "Yoga" },
  { type: "hiit", icon: Zap, label: "HIIT" },
  { type: "walking", icon: Footprints, label: "Walking" },
  { type: "other", icon: CircleEllipsis, label: "Other" },
] as const;

/** The unit a goal is counted in: a reading in another one (water in glasses) has no goal. */
export const goalFor = (type: string, unit: string) => (metricTypes.find((m) => m.type === type)?.unit === unit ? GOALS[type] : undefined);

export const GOALS: Partial<Record<string, number>> = { sleep: 8, steps: 10000, calories: 2200, water: 3 };
