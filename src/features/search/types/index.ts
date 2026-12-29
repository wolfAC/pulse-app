export type Category = "Finance" | "Goals" | "Health" | "Performance" | "Notifications" | "Events" | "Habits" | "Learning" | "Settings" | "History";

export interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  /** At the right of the row: an amount, and what it is out of. */
  value?: string;
  valueSub?: string;
  /** 0 to 1, for budgets. */
  level?: number;
  over?: boolean;
  /** Extra terms matched during fuzzy search but not shown in the row (e.g. tags, author). */
  keywords?: string;
}

export interface GlobalSearchProps {
  onClose: () => void;
}
