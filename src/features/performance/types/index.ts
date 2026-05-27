export type ReviewPeriod = "daily" | "weekly" | "monthly";

export interface ReviewFormData {
  createdAt: string;
  period: ReviewPeriod;
  metrics: ReviewMetrics;
  highlights: string[];
  blockers: string[];
  improvements: string[];
  notes: string;
}

export interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  review?: Review | null;
  onSave: (review: Omit<Review, "id" | "overallScore">) => void;
}

export interface ReviewMetrics {
  productivity: number; // 0-100
  quality: number; // 0-100
  communication: number; // 0-100
  learning: number; // 0-100
}

export interface Review {
  id: string;
  userEmail: string;
  period: ReviewPeriod;
  overallScore: number; // 0-100, calculated from metrics
  metrics: ReviewMetrics;
  highlights: string[];
  blockers: string[];
  improvements: string[];
  notes?: string;
  createdAt: string;
}

export const periodLabels: Record<ReviewPeriod, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

export const metricLabels: Record<keyof ReviewMetrics, string> = {
  productivity: "Productivity",
  quality: "Quality",
  communication: "Communication",
  learning: "Learning",
};

export const metricIcons: Record<keyof ReviewMetrics, string> = {
  productivity: "Zap",
  quality: "Award",
  communication: "MessageSquare",
  learning: "BookOpen",
};

export interface PerformanceState {
  reviews: Review[];
  loading: boolean;
}
