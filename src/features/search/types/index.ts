export type Category = "Finance" | "Goals" | "Health" | "Performance" | "Notifications" | "Events" | "Habits" | "Learning" | "Settings" | "History";

export interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  badge?: string;
  badgeColor?: string;
}

export interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}
