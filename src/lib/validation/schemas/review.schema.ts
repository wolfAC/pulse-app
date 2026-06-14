import { z } from "zod";

export const reviewSchema = z.object({
  createdAt: z.number(),
  period: z.enum(["daily", "weekly", "monthly"]),
  metrics: z.object({
    productivity: z.number().min(0).max(100),
    quality: z.number().min(0).max(100),
    communication: z.number().min(0).max(100),
    learning: z.number().min(0).max(100),
  }),
  highlights: z.array(z.string()),
  blockers: z.array(z.string()),
  improvements: z.array(z.string()),
  notes: z.string().max(2000).optional(),
});

export type ReviewFormData = z.infer<typeof reviewSchema>;
