import { Bug, Lightbulb, MessageSquare } from "lucide-react";
import { Category, CategoryMeta } from "../types";

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "feedback",
    label: "General Feedback",
    description: "Share your thoughts",
    icon: MessageSquare,
    activeColor: "border-info/40 bg-info/10 text-info",
    badgeClass: "bg-info/15 text-info border-info/20",
    ring: "ring-info/30",
  },
  {
    id: "bug",
    label: "Bug Report",
    description: "Something isn't working",
    icon: Bug,
    activeColor: "border-destructive/40 bg-destructive/10 text-destructive",
    badgeClass: "bg-destructive/15 text-destructive border-destructive/20",
    ring: "ring-destructive/30",
  },
  {
    id: "feature",
    label: "Feature Request",
    description: "Suggest something new",
    icon: Lightbulb,
    activeColor: "border-chart-3/40 bg-chart-3/10 text-chart-3",
    badgeClass: "bg-chart-3/15 text-chart-3 border-chart-3/20",
    ring: "ring-chart-3/30",
  },
];

export const PLACEHOLDERS: Record<Category, string> = {
  feedback:
    "Tell us what you think about Pulse. What do you love? What could be better?",
  bug: "Describe the issue — what happened, what you expected, and steps to reproduce it.",
  feature:
    "What would you like to see in Pulse? Describe the feature and how it would help you.",
};

export const SUBJECTS: Record<Category, string> = {
  feedback: "Feedback",
  bug: "Bug Report",
  feature: "Feature Request",
};
