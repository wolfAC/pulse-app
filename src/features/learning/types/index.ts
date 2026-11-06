import { SyncableEntity } from "@/db/base/syncable";

export type LearningItemType =
  | "course"
  | "book"
  | "certification"
  | "video"
  | "workshop"
  | "skill-practice"
  | "drill"
  | "project"
  | "research"
  | "problem-solving"
  | "architecture-design"
  | "podcast"
  | "article"
  | "mentoring"
  | "custom";

export interface LearningItem extends SyncableEntity {
  id: string;
  type: LearningItemType;
  title: string;
  status: string;
  learningKey: string;

  // Custom type info
  customTypeName?: string;

  // Open string fields
  platform?: string;
  organiser?: string;
  provider?: string;
  source?: string;
  authors?: string;
  domain?: string;
  location?: string;
  category?: string;
  difficulty?: string;
  currentLevel?: string;
  practiceFrequency?: string;
  usedAt?: string;
  author?: string; // specifically for book

  // URLs
  url?: string;
  resourceUrl?: string;

  // Dates (epoch ms)
  examDate?: number;
  eventDate?: number;
  publishedDate?: number;
  startDate?: number;
  completedDate?: number;

  // Numbers
  totalHours?: number;
  completedHours?: number;
  totalPages?: number;
  currentPage?: number;
  studyHours?: number;
  durationMins?: number;
  watchedMins?: number;
  totalSessions?: number;
  totalReps?: number;
  completedReps?: number;
  timeSpentMins?: number;
  score?: number;
  targetScore?: number;
  rating?: number;

  notes?: string;
  tags: string[];
  context?: "work" | "personal";
}

export type NewLearningItem = Omit<LearningItem, "id" | "createdAt" | "updatedAt" | "deleted" | "deletedAt" | "sourceDevice" | "syncVersion"> & {
  tags?: string[];
};

export interface LearningStats {
  totalItems: number;
  completedItems: number;
  inProgressItems: number;
  byType: Record<LearningItemType, { total: number; completed: number }>;
  totalHoursLearned: number;
  booksRead: number;
  coursesCompleted: number;
  certsPassed: number;
  videosWatched: number;
  workshopsAttended: number;
  skillsActive: number;
  problemsSolved: number;
  projectsCompleted: number;
  researchRead: number;
}
