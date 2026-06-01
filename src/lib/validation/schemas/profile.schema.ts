import { z } from "zod";

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name too long"),
  email: z.string().trim().email("Invalid email address").max(255, "Email too long"),
  pin: z.string().regex(/^\d{4,6}$/, "PIN must be 4-6 digits"),
  avatarUrl: z.string().url("Invalid avatar URL").optional().or(z.literal("")),
  phoneNumber: z.string().trim().max(20, "Phone number too long").optional(),
  timezone: z.string().min(1, "Timezone is required"),
  language: z.string().min(1, "Language is required"),
  theme: z.enum(["light", "dark", "system"]),
  currency: z.string().min(1, "Currency is required"),
  primaryColor: z.string().optional(),
});

export type Profile = z.infer<typeof profileSchema>;
