import { Goal as GoalSchemaType } from "@/lib/validation/schemas/goal.schema";

export type Priority = "low" | "medium" | "high";

export type DialogTab = "details" | "progress";

export type TabValue = "active" | "completed" | "abandoned";

export interface GoalOptions {
  userEmail?: string;
}

export interface GoalCardProps {
  goal: Goal;
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}

export interface GoalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: Goal | null;
  onSave: (goal: Partial<Goal>) => void;
}

export interface Milestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
}

export type Goal = GoalSchemaType & {
  id: string;
  userEmail: string;
  status: "active" | "completed" | "abandoned";
  progress: number;
  milestones?: Milestone[];
  tasks?: Task[];
  completedDates?: string[];
  createdAt: number;
  updatedAt: number;
};

export interface GoalsState {
  goals: Goal[];
  loading: boolean;
}
