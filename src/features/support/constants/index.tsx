import { Bug, Lightbulb, MessageSquare } from "lucide-react";
import { Category, CategoryMeta } from "../types";

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "feedback",
    label: "General Feedback",
    description: "Share your thoughts",
    icon: MessageSquare,
    activeColor: "border-blue-500/40 bg-blue-500/10 text-blue-400",
    badgeClass: "bg-blue-500/15 text-blue-400 border-blue-500/20",
    ring: "ring-blue-500/30",
  },
  {
    id: "bug",
    label: "Bug Report",
    description: "Something isn't working",
    icon: Bug,
    activeColor: "border-red-500/40 bg-red-500/10 text-red-400",
    badgeClass: "bg-red-500/15 text-red-400 border-red-500/20",
    ring: "ring-red-500/30",
  },
  {
    id: "feature",
    label: "Feature Request",
    description: "Suggest something new",
    icon: Lightbulb,
    activeColor: "border-amber-500/40 bg-amber-500/10 text-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/20",
    ring: "ring-amber-500/30",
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
