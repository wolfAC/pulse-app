import { Award, BookOpen, BrainCircuit, FileSearch, FolderKanban, GraduationCap, Handshake, Mic, Network, Newspaper, Play, Repeat, Tag, Target, Users, type LucideIcon } from "lucide-react";

import { capitalizeFirst } from "@/lib/utils";
import type { LearningItemType } from "../types";

/** Every type, in the order of the tabs and of the pop-up's strip. */
export const TYPES: Record<LearningItemType, { label: string; plural: string; icon: LucideIcon }> = {
  course: { label: "Course", plural: "Courses", icon: GraduationCap },
  book: { label: "Book", plural: "Books", icon: BookOpen },
  certification: { label: "Certificate", plural: "Certificates", icon: Award },
  video: { label: "Video", plural: "Videos", icon: Play },
  workshop: { label: "Workshop", plural: "Workshops", icon: Users },
  "skill-practice": { label: "Skill practice", plural: "Skills", icon: Repeat },
  drill: { label: "Drill", plural: "Drills", icon: Target },
  project: { label: "Project", plural: "Projects", icon: FolderKanban },
  research: { label: "Research", plural: "Research", icon: FileSearch },
  "problem-solving": { label: "Problem solving", plural: "Problems", icon: BrainCircuit },
  "architecture-design": { label: "Architecture", plural: "Design", icon: Network },
  podcast: { label: "Podcast", plural: "Podcasts", icon: Mic },
  article: { label: "Article", plural: "Articles", icon: Newspaper },
  mentoring: { label: "Mentoring", plural: "Mentoring", icon: Handshake },
  custom: { label: "Custom", plural: "Custom", icon: Tag },
};

export const TYPE_KEYS = Object.keys(TYPES) as LearningItemType[];

/** "not-started" reads "Not started". */
export const statusLabel = (status: string) => capitalizeFirst(status === "todo" ? "to do" : status.replaceAll("-", " "));
