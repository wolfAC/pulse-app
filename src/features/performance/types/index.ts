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
  createdAt: number;
  period: ReviewPeriod;
  context?: "work" | "personal";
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
  productivity?: number; // 0-100 (work)
  quality?: number; // 0-100 (work)
  communication?: number; // 0-100 (work)
  learning?: number; // 0-100 (work)
  wellbeing?: number; // 0-100 (personal)
  creativity?: number; // 0-100 (personal)
  relationships?: number; // 0-100 (personal)
  fitness?: number; // 0-100 (personal)
}

export interface Review {
  id: string;
  userEmail: string;
  period: ReviewPeriod;
  context?: "work" | "personal";
  overallScore: number; // 0-100, calculated from metrics
  metrics: ReviewMetrics;
  highlights: string[];
  blockers: string[];
  improvements: string[];
  notes?: string;
  createdAt: number;
}

export interface PerformanceState {
  reviews: Review[];
  loading: boolean;
}
