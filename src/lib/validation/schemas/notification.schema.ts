import { z } from "zod";

export const notificationSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(100, "Title too long"),
  message: z.string().trim().min(1, "Message is required").max(500, "Message too long"),
  category: z.string().min(1, "Category is required"),
  scheduledDate: z.string().min(1, "Scheduled date is required"),
  read: z.boolean().default(false),
  createdAt: z.string().datetime().optional(),
});

export type Notification = z.infer<typeof notificationSchema>;
