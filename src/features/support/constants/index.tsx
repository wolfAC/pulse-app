import { Category } from "../types";

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "feedback", label: "Feedback" },
  { value: "bug", label: "Problem" },
  { value: "feature", label: "Idea" },
];

export const PLACEHOLDERS: Record<Category, string> = {
  feedback: "What do you love, and what could be better?",
  bug: "What happened, and what did you expect?",
  feature: "What would you like to see, and how would it help?",
};

export const SUBJECTS: Record<Category, string> = {
  feedback: "Feedback",
  bug: "Bug Report",
  feature: "Feature Request",
};
