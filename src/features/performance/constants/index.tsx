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
    period: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    score: "bg-emerald-500/10 text-emerald-300 border-emerald-400/30",
    indicator: "from-emerald-500 via-emerald-400 to-emerald-500/50",
    radialColor: "text-emerald-400 stroke-emerald-400",
    progressColor: "[&>div]:bg-emerald-500",
  },
  monthly: {
    period: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    score: "bg-purple-500/10 text-purple-300 border-purple-400/30",
    indicator: "from-purple-500 via-purple-400 to-purple-500/50",
    radialColor: "text-purple-400 stroke-purple-400",
    progressColor: "[&>div]:bg-purple-500",
  },
};
