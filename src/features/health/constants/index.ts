import type { Medicine } from "@/features/health/types";

export const FREQUENCY_LABELS: Record<Medicine["frequency"], string> = {
  daily: "Once daily",
  twice_daily: "Twice daily",
  weekly: "Weekly",
};
