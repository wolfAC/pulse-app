import { z } from "zod";

const baseSchema = z.object({
  title: z.string().min(2).max(120),
  status: z.string(),
  notes: z.string().max(2000).optional(),
  tags: z.array(z.string()).default([]),
});

const courseSchema = baseSchema.extend({
  type: z.literal("course"),
  platform: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  totalHours: z.number().min(0).optional(),
  completedHours: z.number().min(0).optional(),
  status: z.enum(["not-started", "in-progress", "completed", "paused"]),
  startDate: z.number().optional(),
  completedDate: z.number().optional(),
  rating: z.number().min(1).max(5).optional(),
});

const bookSchema = baseSchema.extend({
  type: z.literal("book"),
  author: z.string().min(2).max(120),
  totalPages: z.number().min(0).optional(),
  currentPage: z.number().min(0).optional(),
  status: z.enum(["not-started", "in-progress", "completed", "abandoned"]),
  startDate: z.number().optional(),
  completedDate: z.number().optional(),
  rating: z.number().min(1).max(5).optional(),
});

const certificationSchema = baseSchema.extend({
  type: z.literal("certification"),
  provider: z.string().max(80).optional(),
  examDate: z.number().optional(),
  status: z.enum(["planning", "studying", "passed", "failed"]),
  score: z.number().optional(),
  targetScore: z.number().optional(),
  studyHours: z.number().min(0).optional(),
});

const videoSchema = baseSchema.extend({
  type: z.literal("video"),
  platform: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  durationMins: z.number().min(0).optional(),
  watchedMins: z.number().min(0).optional(),
  status: z.enum(["to-watch", "watching", "watched"]),
  rating: z.number().min(1).max(5).optional(),
});

const workshopSchema = baseSchema.extend({
  type: z.literal("workshop"),
  organiser: z.string().max(80).optional(),
  eventDate: z.number().optional(),
  location: z.string().max(120).optional(),
  status: z.enum(["planned", "attended", "missed"]),
  rating: z.number().min(1).max(5).optional(),
});

const skillPracticeSchema = baseSchema.extend({
  type: z.literal("skill-practice"),
  platform: z.string().max(80).optional(),
  currentLevel: z.string().max(50).optional(),
  practiceFrequency: z.string().max(50).optional(),
  totalSessions: z.number().min(0).optional(),
  status: z.enum(["active", "paused", "completed", "dropped"]),
});

const drillSchema = baseSchema.extend({
  type: z.literal("drill"),
  platform: z.string().max(80).optional(),
  totalReps: z.number().min(0).optional(),
  completedReps: z.number().min(0).optional(),
  status: z.enum(["active", "paused", "mastered"]),
});

const projectSchema = baseSchema.extend({
  type: z.literal("project"),
  domain: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  status: z.enum([
    "planning",
    "in-progress",
    "completed",
    "paused",
    "abandoned",
  ]),
  startDate: z.number().optional(),
  completedDate: z.number().optional(),
});

const researchSchema = baseSchema.extend({
  type: z.literal("research"),
  source: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  authors: z.string().max(120).optional(),
  publishedDate: z.number().optional(),
  status: z.enum(["to-read", "reading", "read", "summarised"]),
  rating: z.number().min(1).max(5).optional(),
});

const problemSolvingSchema = baseSchema.extend({
  type: z.literal("problem-solving"),
  platform: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  difficulty: z.enum(["easy", "medium", "hard"]),
  category: z.string().max(80).optional(),
  status: z.enum(["todo", "attempted", "solved", "needs-review"]),
  timeSpentMins: z.number().min(0).optional(),
});

const architectureDesignSchema = baseSchema.extend({
  type: z.literal("architecture-design"),
  domain: z.string().max(80).optional(),
  resourceUrl: z.string().url().optional().or(z.literal("")),
  status: z.enum(["todo", "in-progress", "mastered"]),
});

const podcastSchema = baseSchema.extend({
  type: z.literal("podcast"),
  platform: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  durationMins: z.number().min(0).optional(),
  watchedMins: z.number().min(0).optional(),
  status: z.enum(["to-listen", "listening", "listened"]),
  rating: z.number().min(1).max(5).optional(),
});

const articleSchema = baseSchema.extend({
  type: z.literal("article"),
  source: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  status: z.enum(["to-read", "reading", "read"]),
  rating: z.number().min(1).max(5).optional(),
});

const mentoringSchema = baseSchema.extend({
  type: z.literal("mentoring"),
  organiser: z.string().max(80).optional(),
  platform: z.string().max(80).optional(),
  eventDate: z.number().optional(),
  totalSessions: z.number().min(0).optional(),
  status: z.enum(["planned", "ongoing", "completed", "paused"]),
  rating: z.number().min(1).max(5).optional(),
});

const customSchema = baseSchema.extend({
  type: z.literal("custom"),
  customTypeName: z.string().min(2).max(80),
  source: z.string().max(80).optional(),
  url: z.string().url().optional().or(z.literal("")),
  status: z.enum(["todo", "in-progress", "done"]),
});

export const learningItemSchema = z.discriminatedUnion("type", [
  courseSchema,
  bookSchema,
  certificationSchema,
  videoSchema,
  workshopSchema,
  skillPracticeSchema,
  drillSchema,
  projectSchema,
  researchSchema,
  problemSolvingSchema,
  architectureDesignSchema,
  podcastSchema,
  articleSchema,
  mentoringSchema,
  customSchema,
]);

export type LearningItemInput = z.infer<typeof learningItemSchema>;
