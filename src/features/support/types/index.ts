export type Category = "feedback" | "bug" | "feature";

export interface SupportFormData {
  category: Category;
  subject: string;
  message: string;
  replyTo: string;
}
