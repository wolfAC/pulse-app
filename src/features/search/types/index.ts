export type Category = "Finance" | "Goals" | "Health" | "Performance" | "Notifications" | "Events" | "Habits" | "Learning" | "Settings" | "History";

export interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  badge?: string;
  badgeColor?: string;
  /** Extra terms matched during fuzzy search but not shown in the row (e.g. tags, author). */
  keywords?: string;
}

export interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}
