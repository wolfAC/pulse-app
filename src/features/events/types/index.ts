export type EventCategory = "personal" | "career" | "finance" | "health" | "productivity";
export type EventImpactLevel = 1 | 2 | 3 | 4 | 5;

/** One reminder on an event: fires `offsetMin` minutes before it starts (0 = at the start), with an optional note. */
export interface EventReminder {
  offsetMin: number;
  note?: string;
}

export interface Event {
  id: string;
  userEmail: string;
  title: string;
  description: string;
  category: EventCategory;
  startDate: string; // ISO string
  endDate?: string; // ISO string
  startTime?: string; // "HH:mm", local. Reminders count from here (09:00 when unset)
  reminders?: EventReminder[];
  tags: string[];
  impactLevel: EventImpactLevel;
  createdAt: number;
  updatedAt: number;
}
