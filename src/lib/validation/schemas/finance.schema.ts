import { z } from "zod";

export const transactionSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  date: z.string().min(1, "Date is required"),
  counterParty: z.string().trim().max(100, "Counter party too long").optional(),
  category: z.string().min(1, "Category is required"),
  type: z.enum(["expense", "income"]),
  note: z.string().trim().max(255, "Note too long").optional(),
  currency: z.string().optional(),
  createdAt: z.number().optional(),
  updatedAt: z.number().optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50, "Name too long"),
  type: z.enum(["income", "expense"]),
  icon: z.string().optional(),
  color: z.string().optional(),
  parentId: z.string().optional(),
});

export const budgetSchema = z.object({
  category: z.string().min(1, "Category is required"),
  limit: z.coerce.number().positive("Budget limit must be greater than zero"),
  month: z.string().min(1, "Month is required"), // YYYY-MM
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");

export const recurringSchema = z.object({
  title: z.string().trim().min(1, "Give it a name").max(60, "Name too long"),
  type: z.enum(["expense", "income"]),
  category: z.string().min(1, "Category is required"),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  frequency: z.enum(["daily", "weekly", "biweekly", "monthly", "yearly"]),
  startDate: day,
  endDate: z.union([day, z.literal("")]).optional(),
  counterParty: z.string().trim().max(100, "Name too long").optional(),
});

export const loanSchema = z.object({
  title: z.string().trim().min(1, "Give the loan a name").max(60, "Name too long"),
  lender: z.string().trim().max(100, "Name too long").optional(),
  principal: z.coerce.number().positive("Enter the loan amount"),
  annualRatePct: z.coerce.number().min(0, "Rate can't be negative").max(60, "Rate must be 60% or less"),
  rateType: z.enum(["reducing", "flat"]),
  tenureValue: z.coerce.number().int("Whole numbers only").positive("Enter the tenure"),
  tenureUnit: z.enum(["months", "years"]),
  firstEmiDate: day,
  /** Blank means "use the calculated EMI". */
  emiAmount: z.union([z.coerce.number().positive("EMI must be greater than zero"), z.literal("")]).optional(),
});

/** "EMI and months left" entry. Numbers are kept as typed (blank allowed) and read by the form. */
export const quickLoanSchema = z.object({
  title: z.string().trim().min(1, "Give the loan a name").max(60, "Name too long"),
  lender: z.string().trim().max(100, "Name too long").optional(),
  emi: z.string().optional(),
  left: z.string().optional(),
  paid: z.string().optional(),
  nextEmiDate: day,
  schedule: z.string().optional(),
});

export const debtSchema = z.object({
  person: z.string().trim().min(1, "Who is it with?").max(60, "Name too long"),
  direction: z.enum(["owed_to_me", "i_owe"]),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  reason: z.string().trim().max(120, "Too long").optional(),
  date: day,
});

export const splitSchema = z.object({
  shares: z
    .array(
      z.object({
        person: z.string().trim().min(1, "Name the person").max(60, "Name too long"),
        amount: z.coerce.number().positive("Above zero"),
      }),
    )
    .min(1, "Add at least one person"),
});

export type Transaction = z.infer<typeof transactionSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Budget = z.infer<typeof budgetSchema>;
export type RecurringFormValues = z.infer<typeof recurringSchema>;
export type LoanFormValues = z.infer<typeof loanSchema>;
export type QuickLoanFormValues = z.infer<typeof quickLoanSchema>;
export type DebtFormValues = z.infer<typeof debtSchema>;
export type SplitFormValues = z.infer<typeof splitSchema>;
