export type ReviewPeriod = "daily" | "weekly" | "monthly";

export interface RadialScoreProps {
  score: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
  color?: string; // e.g. "text-emerald-400 stroke-emerald-400"
}

export interface PerformanceOptions {
  userEmail?: string;
}

export interface ReviewCardProps {
  review: Review;
  onEdit: (review: Review) => void;
  onDelete: (id: string) => void;
}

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
  currentEmail: string;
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

export interface PerformanceState {
  reviews: Review[];
  loading: boolean;
}
