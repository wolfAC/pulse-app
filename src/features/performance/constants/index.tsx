import { ReviewMetrics, ReviewPeriod } from "../types";

export const WORK_METRICS: Array<keyof ReviewMetrics> = ["productivity", "quality", "communication", "learning"];
export const PERSONAL_METRICS: Array<keyof ReviewMetrics> = ["wellbeing", "creativity", "relationships", "fitness"];

export const periodTabs = [
  { value: "daily" as const, label: "Daily" },
  { value: "weekly" as const, label: "Weekly" },
  { value: "monthly" as const, label: "Monthly" },
];

export const periodLabels: Record<ReviewPeriod, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

export const metricLabels: Record<keyof ReviewMetrics, string> = {
  productivity: "Productivity",
  quality: "Quality",
  communication: "Communication",
  learning: "Learning",
  wellbeing: "Wellbeing",
  creativity: "Creativity",
  relationships: "Relationships",
  fitness: "Fitness",
};

