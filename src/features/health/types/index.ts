import { HealthEntry } from "@/db/types";
import type { LucideIcon } from "lucide-react";

export type HealthTab = "metric" | "workout" | "medicine";

export interface HealthLogsProps {
  userEmail?: string;
  isLoading: boolean;
}

export interface WorkoutsSectionProps {
  userEmail: string;
  isLoading: boolean;
}

export interface HealthOptions {
  userEmail?: string;
}

export interface MetricConfig {
  icon: React.ElementType;
  label: string;
  unit: string;
  color?: string;
}

export interface WorkoutCardProps {
  workout: Workout;
  /** Totals of the calendar week this workout falls in (all workouts, not only the filtered month). */
  weekTotal: { distance: number; duration: number };
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
}

export interface HealthOverviewProps {
  userEmail?: string;
  isLoading: boolean;
}

export interface AddEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  medicineId?: string;
  entryId?: string;
  workoutId?: string;
  defaultTab?: HealthTab;
  onSave?: (data: HealthFormData, tab: HealthTab) => Promise<void>;
}

export interface MetricCardProps {
  title: string;
  /** Latest logged value, already formatted ("—" when nothing is logged). */
  value: string;
  /** Daily goal text, e.g. "8h daily goal". */
  target: string;
  icon: LucideIcon;
  color: string;
  /** Last 7 calendar days, oldest first, today last. `null` = nothing logged that day. */
  history?: (number | null)[];
  /** Narrow weekday initials for `history`, same length. */
  dayLabels?: string[];
  /** Formats a raw value for captions and the chart description. */
  format?: (value: number) => string;
  /** true: a rise is good; false: a rise is bad; undefined: no judgement (neutral colour). */
  higherIsBetter?: boolean;
}

export interface HealthFormData {
  date: string;
  metricType: HealthMetricType;
  metricValue: string;
  workoutType: WorkoutType;
  workoutName: string;
  workoutDuration: string;
  workoutCalories: string;
  workoutDistance: string;
  medName: string;
  medDose: string;
  medUnit: string;
  medFrequency: Medicine["frequency"];
  notes: string;
}

export enum HealthMetricType {
  Sleep = "sleep",
  Steps = "steps",
  Calories = "calories",
  Water = "water",
  HeartRate = "heart_rate",
  Weight = "weight",
}

export enum WorkoutType {
  Running = "running",
  Cycling = "cycling",
  Swimming = "swimming",
  Strength = "strength",
  Yoga = "yoga",
  HiiT = "hiit",
  Walking = "walking",
  Other = "other",
}

export interface HealthMetric {
  type: HealthMetricType;
  currentValue: number;
  targetValue: number;
  unit: string;
  trend: number; // percentage change from previous period
  history: { date: string; value: number }[];
}

export interface Workout {
  id: string;
  userEmail: string;
  type: WorkoutType;
  name: string;
  duration: number; // in minutes
  caloriesBurned: number;
  distance?: number; // in km
  notes?: string;
  createdAt: number;
}

export interface HealthStats {
  sleep: HealthMetric;
  steps: HealthMetric;
  calories: HealthMetric;
  water: HealthMetric;
}

export interface HealthState {
  entries: HealthEntry[];
  workouts: Workout[];
  medicines: Medicine[];
  medicineLogs: MedicineLog[];
  loading: boolean;
}

export interface Medicine {
  id: string;
  userEmail: string;
  name: string;
  dose: string;
  unit: string;
  frequency: "daily" | "twice_daily" | "weekly";
  notes?: string;
  createdAt: number;
}

export interface MedicineLog {
  id: string;
  userEmail: string;
  medicineId: string;
  takenAt: number;
  notes?: string;
  scheduledDate: string;
}

export interface MedicinesSectionProps {
  userEmail: string;
  isLoading: boolean;
}
