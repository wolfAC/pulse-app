import { TransactionType } from "@/db/entities";
import type { Budget, Debt, Loan, SavingsGoal, Transaction } from "@/db/types";
import type { PersonGroup } from "../utils/transfer-labels";
import type { ParsedRow, StatementCheck, StatementClosing } from "@/workers/statement-parser.worker";
import { useStatementParser } from "../hooks/use-statement-parser";
import { PROVIDERS } from "../constants";

export interface BudgetsOverviewProps {
  viewMode: string;
  currentEmail: string;
  onAddBudget: () => void;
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
  /** The loan this EMI belongs to (only for the EMI & Loans category). */
  loanId?: string;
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
  | "password"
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
  /** Locked statements: what is typed so far, and how to try it */
  password: string;
  setPassword: (v: string) => void;
  onUnlock: () => void;
  /** Person-to-person payments that need a label, and what was chosen for each */
  labelGroups: PersonGroup[];
  choices: Record<string, string>;
  setChoice: (key: string, value: string) => void;
  remember: boolean;
  setRemember: (v: boolean) => void;
  loans: Loan[];
  debts: Debt[];
  /** The category a row will be saved under: the user's label, their saved rule, or the keywords */
  categoryOf: (row: ParsedRow) => string;
  /** Offer the newest balance as the bank balance for the forecast */
  canSetBalance: boolean;
  useBalance: boolean;
  setUseBalance: (v: boolean) => void;
}

export type ParserStatus = "idle" | "parsing" | "password" | "done" | "error";

export interface ParserState {
  status: ParserStatus;
  progress: number;
  rows: ParsedRow[];
  errorMsg: string;
  detectedProvider: string;
  /** The file is locked and the password given (if any) was wrong */
  passwordIncorrect: boolean;
  /** How what was read compares with the statement's own summary, when it has one */
  check?: StatementCheck;
  /** The balance after the newest row */
  closing?: StatementClosing;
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
