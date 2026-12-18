import {
  Car,
  Gift,
  Home,
  PersonStanding,
  Plane,
  Shield,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";
import { ParserState, Transaction } from "../types";

export const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-5)",
  "var(--chart-4)",
  "var(--info)",
];

export const ICON_MAP: Record<string, LucideIcon> = {
  Target,
  Plane,
  Car,
  Home,
  Shield,
  Gift,
  Sparkles,
  PersonStanding,
};

export const ICON_OPTIONS = [
  { value: "Target", label: "Goal" },
  { value: "Plane", label: "Travel" },
  { value: "Car", label: "Vehicle" },
  { value: "Home", label: "Home" },
  { value: "Shield", label: "Emergency" },
  { value: "Gift", label: "Gift" },
  { value: "Sparkles", label: "Other" },
];

export const WK_LABELS = ["Wk 1", "Wk 2", "Wk 3", "Wk 4"];

export const TREND_COLOR = "var(--chart-1)";
export const INCOME_COLOR = "var(--success)";
export const EXPENSE_COLOR = "var(--destructive)";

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
  income: ["Salary", "Freelance", "Bonus", "Reimbursement", "Investments", "Gifts", "Other Income"],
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
    "Savings & Investments",
    "EMI & Loans",
    "Other",
  ],
  workExpense: [
    "Office Supplies",
    "Travel & Accommodation",
    "Software & Tools",
    "Professional Training",
    "Client Entertainment",
    "Other Work",
  ],
};

export const categoryIcons: Record<string, string> = {
  Salary: "Briefcase",
  Freelance: "Laptop",
  Bonus: "BadgeDollarSign",
  Reimbursement: "Receipt",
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
  "Savings & Investments": "PiggyBank",
  "EMI & Loans": "Landmark",
  Other: "MoreHorizontal",
  "Office Supplies": "Package",
  "Travel & Accommodation": "Hotel",
  "Software & Tools": "Monitor",
  "Professional Training": "BookOpen",
  "Client Entertainment": "Users",
  "Other Work": "Briefcase",
};

export const INIT: ParserState = {
  status: "idle",
  progress: 0,
  rows: [],
  errorMsg: "",
  detectedProvider: "",
  passwordIncorrect: false,
};

// ─── Provider metadata ────────────────────────────────────────────────────────

export const PROVIDERS = [
  {
    id: "gpay",
    label: "Google Pay",
    description: "Monthly UPI statement PDF from Google Pay app",
    icon: "G",
    source: "gpay-pdf" as Transaction["source"],
  },
  {
    id: "canara",
    label: "Canara Bank",
    description: "Account statement PDF from Canara Bank net banking",
    icon: "C",
    source: "manual" as Transaction["source"],
  },
  {
    id: "sbi",
    label: "State Bank of India",
    description: "Statement of Account PDF from YONO or SBI net banking (locked files ask for the password)",
    icon: "S",
    source: "manual" as Transaction["source"],
  },
] as const;
