import {
  Car,
  Gift,
  Home,
  PersonStanding,
  Plane,
  Shield,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";

export const ICON_MAP: Record<string, LucideIcon> = {
  Target,
  Plane,
  Car,
  Home,
  Shield,
  Gift,
  Sparkles,
  PersonStanding,
};

export const ICON_OPTIONS = [
  { value: "Target", label: "Goal" },
  { value: "Plane", label: "Travel" },
  { value: "Car", label: "Vehicle" },
  { value: "Home", label: "Home" },
  { value: "Shield", label: "Emergency" },
  { value: "Gift", label: "Gift" },
  { value: "Sparkles", label: "Other" },
];

export const WK_LABELS = ["Wk 1", "Wk 2", "Wk 3", "Wk 4"];

export const TREND_COLOR = "#6366f1";
export const INCOME_COLOR = "#10b981";
export const EXPENSE_COLOR = "#f43f5e";
