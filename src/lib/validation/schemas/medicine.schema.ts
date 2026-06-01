import { z } from "zod";

export const medicineSchema = z.object({
  name: z.string().trim().min(1, "Medicine name is required").max(100, "Name too long"),
  dose: z.string().trim().min(1, "Dosage is required"),
  unit: z.string().trim().min(1, "Unit is required"),
  frequency: z.enum(["daily", "twice_daily", "weekly"]),
  notes: z.string().trim().max(1000, "Notes too long").optional(),
  createdAt: z.string().datetime().optional(),
});

export const medicineLogSchema = z.object({
  medicineId: z.string().min(1, "Medicine is required"),
  scheduledDate: z.string().min(1, "Scheduled date is required"),
  takenAt: z.string().datetime(),
});

export type Medicine = z.infer<typeof medicineSchema>;
export type MedicineLog = z.infer<typeof medicineLogSchema>;
