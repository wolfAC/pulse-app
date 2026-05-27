export type Category = "feedback" | "bug" | "feature";

export interface CategoryMeta {
  id: Category;
  label: string;
  description: string;
  icon: React.ElementType;
  activeColor: string;
  badgeClass: string;
  ring: string;
}
