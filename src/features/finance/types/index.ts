import { TransactionType } from "@/db/entities";
import type { Budget, SavingsGoal, Transaction } from "@/db/types";
import { ParsedRow } from "@/workers/statement-parser.worker";
import { useStatementParser } from "../hooks/use-statement-parser";
import { PROVIDERS } from "../constants";

export interface BudgetsOverviewProps {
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
  context?: "work" | "personal";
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
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  editingGoalId?: string | null;
  onSave?: (data: SavingsGoalFormData) => Promise<void>;
}

export interface BudgetDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  budget?: Budget | null;
  editingBudgetId?: string | null;
  onSave?: (data: BudgetFormData) => void;
}

export interface TransactionDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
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

export interface SavingsSectionProps {
  viewMode: string;
  currentEmail: string;
  onAddSavingsGoal: () => void;
}

export interface TransactionsSectionProps {
  viewMode: string;
  currentEmail: string;
  onImportTransaction: () => void;
  onAddTransaction: () => void;
}

export interface ContentProps {
  derivedStatementImportStep: StatementImportStep;
  step: StatementImportStep;
  parser: ReturnType<typeof useStatementParser>;
  selectedProvider: (typeof PROVIDERS)[number] | undefined;
  providerId: string;
  fileName: string;
  parseDurationMs: number;
  includeSelf: boolean;
  selfRows: ParsedRow[];
  regularRows: ParsedRow[];
  visibleRows: ParsedRow[];
  income: number;
  expenses: number;
  importedCount: number;
  duplicateCount: number;
  fileRef: React.RefObject<HTMLInputElement | null>;
  setIncludeSelf: (v: boolean) => void;
  handleFile: (f: File) => void;
  onDrop: (e: React.DragEvent) => void;
  onBack: () => void;
  onReset: () => void;
  onSelectProvider: (id: string) => void; // ← new
}

export type ParserStatus = "idle" | "parsing" | "done" | "error";

export interface ParserState {
  status: ParserStatus;
  progress: number;
  rows: ParsedRow[];
  errorMsg: string;
  detectedProvider: string;
}

export interface CategoryPieChartProps {
  data: { category: string; amount: number }[];
}

export interface BudgetOptions {
  userEmail?: string;
  month?: string;
  walletId?: string;
}

export interface TransactionOptions {
  userEmail?: string;
  walletId?: string;
  categoryId?: string;
  limit?: number;
  offset?: number;
  all?: boolean;
}

export type { Budget, SavingsGoal, Transaction, TransactionType };
