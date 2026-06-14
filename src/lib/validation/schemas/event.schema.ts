import { z } from "zod";

export const eventSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(100, "Title too long"),
  description: z.string().trim().max(1000, "Description too long").optional(),
  category: z.enum(["personal", "career", "finance", "health", "productivity"], {
    errorMap: () => ({ message: "Category is required" }),
  }),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().optional(),
  tags: z.array(z.string()).default([]),
  impactLevel: z.coerce.number().pipe(z.literal(1).or(z.literal(2)).or(z.literal(3)).or(z.literal(4)).or(z.literal(5))),
  createdAt: z.number().optional(),
  updatedAt: z.number().optional(),
}).superRefine((data, ctx) => {
  if (data.endDate && data.startDate && data.endDate < data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "End date cannot be before start date",
      path: ["endDate"],
    });
  }
});

export type Event = z.infer<typeof eventSchema>;
