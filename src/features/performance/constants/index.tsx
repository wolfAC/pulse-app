import { Award, BookOpen, MessageSquare, Zap } from "lucide-react";

export const metricIcons = {
  productivity: Zap,
  quality: Award,
  communication: MessageSquare,
  learning: BookOpen,
};

export const periodTabs = [
  { value: "daily" as const, label: "Daily" },
  { value: "weekly" as const, label: "Weekly" },
  { value: "monthly" as const, label: "Monthly" },
];
