import { HealthEntry } from "@/db/types";

export type HealthTab = "metric" | "workout" | "medicine";

export interface HealthOptions {
  userEmail?: string;
}

export interface MetricConfig {
  icon: React.ElementType;
  label: string;
  unit: string;
  color?: string;
}

export interface AddEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  medicineId?: string;
  entryId?: string;
  workoutId?: string;
  defaultTab?: HealthTab;
  onSave?: (data: HealthFormData, tab: HealthTab) => Promise<void>;
  /** Edit only: removes the record. The page owns the toast. */
  onDelete?: () => Promise<void>;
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
