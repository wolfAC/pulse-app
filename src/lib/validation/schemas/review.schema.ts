import { z } from "zod";

export const reviewSchema = z.object({
  period: z.enum(["daily", "weekly", "monthly", "quarterly", "yearly"]),
  date: z.string().min(1, "Date is required"),
  overallScore: z.number().min(0).max(10),
  notes: z.string().trim().max(2000, "Notes too long").optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});

export type Review = z.infer<typeof reviewSchema>;
