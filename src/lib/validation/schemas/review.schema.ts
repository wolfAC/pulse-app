import { z } from "zod";

export const reviewSchema = z.object({
  createdAt: z.number(),
  period: z.enum(["daily", "weekly", "monthly"]),
  context: z.enum(["work", "personal"]).optional(),
  metrics: z.object({
    productivity: z.number().min(0).max(100).optional(),
    quality: z.number().min(0).max(100).optional(),
    communication: z.number().min(0).max(100).optional(),
    learning: z.number().min(0).max(100).optional(),
    wellbeing: z.number().min(0).max(100).optional(),
    creativity: z.number().min(0).max(100).optional(),
    relationships: z.number().min(0).max(100).optional(),
    fitness: z.number().min(0).max(100).optional(),
  }),
  highlights: z.array(z.string()),
  blockers: z.array(z.string()),
  improvements: z.array(z.string()),
  notes: z.string().max(2000).optional(),
});

export type ReviewFormData = z.infer<typeof reviewSchema>;
