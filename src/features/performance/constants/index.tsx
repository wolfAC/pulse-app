import React from "react";
import { Award, BookOpen, Dumbbell, Heart, MessageSquare, Palette, Users, Zap } from "lucide-react";
import { ReviewMetrics, ReviewPeriod } from "../types";

export const metricIcons: Record<keyof ReviewMetrics, React.ElementType> = {
  productivity: Zap,
  quality: Award,
  communication: MessageSquare,
  learning: BookOpen,
  wellbeing: Heart,
  creativity: Palette,
  relationships: Users,
  fitness: Dumbbell,
};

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

export const periodStyles: Record<
  string,
  {
    period: string;
    score: string;
    indicator: string;
    radialColor: string;
    progressColor: string;
  }
> = {
  daily: {
    period: "bg-primary/20 text-primary border-primary/30",
    score: "bg-primary/10 text-primary/80 border-primary/20",
    indicator: "from-primary via-primary/70 to-primary/30",
    radialColor: "text-primary stroke-primary",
    progressColor: "[&>div]:bg-primary",
  },
  weekly: {
    period: "bg-chart-2/20 text-chart-2 border-chart-2/30",
    score: "bg-chart-2/10 text-chart-2 border-chart-2/30",
    indicator: "from-chart-2 via-chart-2/70 to-chart-2/50",
    radialColor: "text-chart-2 stroke-chart-2",
    progressColor: "[&>div]:bg-chart-2",
  },
  monthly: {
    period: "bg-chart-4/20 text-chart-4 border-chart-4/30",
    score: "bg-chart-4/10 text-chart-4 border-chart-4/30",
    indicator: "from-chart-4 via-chart-4/70 to-chart-4/50",
    radialColor: "text-chart-4 stroke-chart-4",
    progressColor: "[&>div]:bg-chart-4",
  },
};
