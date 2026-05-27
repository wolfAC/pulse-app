export type Category = "feedback" | "bug" | "feature";

export interface SupportFormData {
  category: Category;
  subject: string;
  message: string;
  replyTo: string;
}

export interface CategoryMeta {
  id: Category;
  label: string;
  description: string;
  icon: React.ElementType;
  activeColor: string;
  badgeClass: string;
  ring: string;
}
