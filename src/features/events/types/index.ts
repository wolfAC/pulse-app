export type EventCategory = "personal" | "career" | "finance" | "health" | "productivity";
export type EventImpactLevel = 1 | 2 | 3 | 4 | 5;

export interface Event {
  id: string;
  userEmail: string;
  title: string;
  description: string;
  category: EventCategory;
  startDate: string; // ISO string
  endDate?: string; // ISO string
  tags: string[];
  impactLevel: EventImpactLevel;
  createdAt: number;
  updatedAt: number;
}
