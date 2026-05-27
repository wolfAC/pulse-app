import { TransactionType } from "@/db/entities";
import type { Budget, SavingsGoal, Transaction } from "@/db/types";

export interface BudgetsOverviewProps {
  isMobile: boolean;
  viewMode: string;
  currentEmail: string;
  onAddBudget: () => void;
}

export interface MonthFilterProps {
  selectedYear: number;
  selectedMonth: number;
  availableYears: number[];
  onChange: (year: number, month: number) => void;
}

export interface TransactionFormData {
  type: TransactionType;
  amount: number;
  currency: string;
  category: string;
  note?: string;
  counterParty?: string;
  date: string;
}

export interface BudgetFormData {
  category: string;
  limit: number;
  month: string;
}

export interface SavingsGoalFormData {
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  icon: string;
  currency: string;
}

export interface GoalFormData {
  type: "goal" | "habit";
  title: string;
  description: string;
  priority: string;
  dueDate?: string;
  milestones: { id: string; title: string; completed: boolean }[];
  tasks: { id: string; title: string; completed: boolean }[];
}

export interface SavingsGoalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGoalId?: string | null;
}

export interface BudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budget?: Budget | null;
  editingBudgetId?: string | null;
  onSave?: (data: BudgetFormData) => void;
}

export interface TransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Transaction;
  onSave?: (data: TransactionFormData) => void;
}

export type StatementImportStep =
  | "select-provider"
  | "upload"
  | "parsing"
  | "preview"
  | "done";

export interface BudgetsState {
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  loading: boolean;
}

export const currencies = [
  { value: "USD", label: "US Dollar ($)" },
  { value: "EUR", label: "Euro (€)" },
  { value: "GBP", label: "British Pound (£)" },
  { value: "JPY", label: "Japanese Yen (¥)" },
  { value: "CAD", label: "Canadian Dollar (C$)" },
  { value: "AUD", label: "Australian Dollar (A$)" },
  { value: "INR", label: "Indian Rupee (₹)" },
];

export const categories = {
  income: ["Salary", "Freelance", "Investments", "Gifts", "Other Income"],
  expense: [
    "Food & Dining",
    "Transportation",
    "Shopping",
    "Entertainment",
    "Bills & Utilities",
    "Healthcare",
    "Education",
    "Travel",
    "Personal Care",
    "Other",
  ],
};

export const categoryIcons: Record<string, string> = {
  Salary: "Briefcase",
  Freelance: "Laptop",
  Investments: "TrendingUp",
  Gifts: "Gift",
  "Other Income": "Plus",
  "Food & Dining": "UtensilsCrossed",
  Transportation: "Car",
  Shopping: "ShoppingBag",
  Entertainment: "Film",
  "Bills & Utilities": "Zap",
  Healthcare: "Heart",
  Education: "GraduationCap",
  Travel: "Plane",
  "Personal Care": "Sparkles",
  Other: "MoreHorizontal",
};

export type { Budget, SavingsGoal, Transaction, TransactionType };
