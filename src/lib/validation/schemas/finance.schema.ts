import { z } from "zod";

export const transactionSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  date: z.string().min(1, "Date is required"),
  counterParty: z.string().trim().max(100, "Counter party too long").optional(),
  category: z.string().min(1, "Category is required"),
  type: z.enum(["expense", "income"]),
  note: z.string().trim().max(255, "Note too long").optional(),
  currency: z.string().optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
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

export type Transaction = z.infer<typeof transactionSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Budget = z.infer<typeof budgetSchema>;
