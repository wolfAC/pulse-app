import type { CalcRow } from "../calc/spec";
import type { AIDomain } from "../types";
import { searchFinance } from "./finance";
import { type HealthRow, searchHealth } from "./health";
import { type ReviewRow, searchPerformance } from "./performance";
import type { Found } from "./question";

/** The stored records of each area, slimmed down, for the search. They stay on this device. */
export interface SearchRecords {
  finance?: readonly CalcRow[];
  health?: readonly HealthRow[];
  performance?: readonly ReviewRow[];
}

export interface SearchOptions {
  today: Date;
  currency?: string;
  /** A taught default for questions without a period. */
  preferred?: "last_month";
}

/** Finds what a question is about in the records of one area, before any model is asked. */
export function searchRecords(domain: AIDomain, question: string, records: SearchRecords | undefined, options: SearchOptions): Found | null {
  if (domain === "finance") return searchFinance(question, records?.finance ?? [], options);
  if (domain === "health") return searchHealth(question, records?.health ?? [], options);
  return searchPerformance(question, records?.performance ?? [], options);
}
