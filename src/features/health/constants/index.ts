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
  { icon: typeof Dumbbell; color: string; bgColor: string; label: string }
> = {
  running: {
    icon: Footprints,
    color: "text-emerald-500",
    bgColor: "bg-emerald-500/10",
    label: "Running",
  },
  cycling: {
    icon: Bike,
    color: "text-sky-500",
    bgColor: "bg-sky-500/10",
    label: "Cycling",
  },
  swimming: {
    icon: Waves,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    label: "Swimming",
  },
  strength: {
    icon: Dumbbell,
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    label: "Strength",
  },
  yoga: {
    icon: PersonStanding,
    color: "text-violet-500",
    bgColor: "bg-violet-500/10",
    label: "Yoga",
  },
  hiit: {
    icon: Zap,
    color: "text-red-500",
    bgColor: "bg-red-500/10",
    label: "HIIT",
  },
  walking: {
    icon: Footprints,
    color: "text-teal-500",
    bgColor: "bg-teal-500/10",
    label: "Walking",
  },
  other: {
    icon: Activity,
    color: "text-gray-500",
    bgColor: "bg-gray-500/10",
    label: "Other",
  },
};

export const METRICS = [
  {
    key: "sleep",
    color: "#6366f1",
    gradientId: "colorSleep",
    label: "Sleep",
    formatter: (v: number) => `${v}h`,
  },
  {
    key: "steps",
    color: "#10b981",
    gradientId: "colorSteps",
    label: "Steps",
    formatter: (v: number) => `${(v / 1000).toFixed(1)}k`,
  },
  {
    key: "calories",
    color: "#f97316",
    gradientId: "colorCalories",
    label: "Calories",
    formatter: (v: number) => `${v} kcal`,
  },
  {
    key: "water",
    color: "#0ea5e9",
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
    color: "text-indigo-500",
    bgColor: "bg-indigo-500/10",
  },
  {
    type: "steps",
    icon: Footprints,
    label: "Steps",
    unit: "steps",
    placeholder: "10000",
    color: "text-emerald-500",
    bgColor: "bg-emerald-500/10",
  },
  {
    type: "calories",
    icon: Flame,
    label: "Calories",
    unit: "kcal",
    placeholder: "2000",
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
  },
  {
    type: "water",
    icon: Droplets,
    label: "Water",
    unit: "L",
    placeholder: "2.5",
    color: "text-sky-500",
    bgColor: "bg-sky-500/10",
  },
  {
    type: "heart_rate",
    icon: Heart,
    label: "Heart Rate",
    unit: "bpm",
    placeholder: "72",
    color: "text-red-500",
    bgColor: "bg-red-500/10",
  },
  {
    type: "weight",
    icon: Scale,
    label: "Weight",
    unit: "kg",
    placeholder: "70",
    color: "text-violet-500",
    bgColor: "bg-violet-500/10",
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
