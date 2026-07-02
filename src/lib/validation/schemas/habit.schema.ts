import { z } from "zod";

export const habitSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80, "Name too long"),
  description: z.string().trim().max(300, "Description too long").optional(),
  frequency: z.enum(["daily", "weekly", "custom"]),
  frequencyDays: z.array(z.number().min(0).max(6)).optional(),
  targetPerWeek: z.number().int().min(1).max(7).optional(),
  reminderTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:mm)").optional().or(z.literal("")),
  color: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, "Invalid hex color").optional().or(z.literal("")),
  startDate: z.number().optional(),
  isArchived: z.boolean().optional(),
  context: z.enum(["work", "personal"]).optional(),
}).refine((data) => {
  if (data.frequency === "custom" && (!data.frequencyDays || data.frequencyDays.length === 0)) {
    return false;
  }
  return true;
}, {
  message: "At least one day must be selected for custom frequency",
  path: ["frequencyDays"],
});

export type HabitInput = z.infer<typeof habitSchema>;
