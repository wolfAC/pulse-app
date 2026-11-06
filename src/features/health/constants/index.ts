import type { Medicine, WorkoutType } from "@/features/health/types";
import {
  Activity,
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

export const workoutConfig: Record<
  WorkoutType,
  { icon: typeof Dumbbell; color: string; label: string }
> = {
  running: {
    icon: Footprints,
    color: "text-chart-2",
    label: "Running",
  },
  cycling: {
    icon: Bike,
    color: "text-info",
    label: "Cycling",
  },
  swimming: {
    icon: Waves,
    color: "text-chart-1",
    label: "Swimming",
  },
  strength: {
    icon: Dumbbell,
    color: "text-chart-3",
    label: "Strength",
  },
  yoga: {
    icon: PersonStanding,
    color: "text-chart-4",
    label: "Yoga",
  },
  hiit: {
    icon: Zap,
    color: "text-chart-5",
    label: "HIIT",
  },
  walking: {
    icon: Footprints,
    color: "text-success",
    label: "Walking",
  },
  other: {
    icon: Activity,
    color: "text-muted-foreground",
    label: "Other",
  },
};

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
    type: "calories",
    icon: Flame,
    label: "Calories",
    unit: "kcal",
    placeholder: "2000",
    color: "text-chart-3",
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
    type: "heart_rate",
    icon: Heart,
    label: "Heart Rate",
    unit: "bpm",
    placeholder: "72",
    color: "text-chart-5",
  },
  {
    type: "weight",
    icon: Scale,
    label: "Weight",
    unit: "kg",
    placeholder: "70",
    color: "text-chart-4",
  },
] as const;

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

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

export const emptyForm = {
  value: "",
  duration: "",
  calories: "",
  distance: "",
  workoutName: "",
  notes: "",
};

export const tabs = [
  { value: "metric" as const, label: "Vital" },
  { value: "workout" as const, label: "Workout" },
  { value: "medicine" as const, label: "Medicine" },
];
