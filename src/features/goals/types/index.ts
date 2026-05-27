export type Priority = "low" | "medium" | "high";

export type DialogTab = "details" | "progress";

export type TabValue = "active" | "completed" | "all";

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

export type Goal = {
  id: string;
  userEmail: string;
  title: string;
  description: string;
  priority: Priority;
  status: "active" | "completed";
  progress: number;
  dueDate?: string;
  milestones?: Milestone[];
  tasks?: Task[];
  type?: "goal" | "habit";
  completedDates?: string[];
  createdAt: string;
};

export interface GoalsState {
  goals: Goal[];
  loading: boolean;
}
