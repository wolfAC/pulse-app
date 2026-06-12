import { typedDb } from "@/db/dexie";
import {
  LearningItem,
  LearningItemType,
  LearningStats,
  NewLearningItem,
} from "@/features/learning/types";
import { generateId } from "@/lib/utils";

async function sha256(message: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function buildLearningKey(item: NewLearningItem): string {
  const i = item as LearningItem;
  const base = `${i.type}::${(i.title || "").toLowerCase().trim()}`;
  let qualifier = "";

  switch (i.type) {
    case "book":
      qualifier = i.author?.toLowerCase().trim() ?? "";
      break;
    case "course":
      qualifier = i.platform?.toLowerCase().trim() ?? "";
      break;
    case "certification":
      qualifier = i.provider?.toLowerCase().trim() ?? "";
      break;
    case "skill-practice":
      qualifier = (i.title || "").toLowerCase().trim();
      break;
    case "custom":
      qualifier = i.customTypeName?.toLowerCase().trim() ?? "";
      break;
    case "video":
      qualifier = i.platform?.toLowerCase().trim() ?? "";
      break;
    case "workshop":
      qualifier = i.organiser?.toLowerCase().trim() ?? "";
      break;
  }

  return `${base}::${qualifier}`;
}

// Since sha256 is async, we'll handle the hashing at the repository level before calling add()
// but the key itself can be stored as the generated hash.
export const learningRepo = {
  async add(item: NewLearningItem): Promise<string> {
    const rawKey = buildLearningKey(item);
    const learningKey = await sha256(rawKey);

    const existing = await typedDb.learningItems
      .where("learningKey")
      .equals(learningKey)
      .filter((i) => !i.deleted)
      .first();

    if (existing) {
      throw new Error("A similar learning item already exists");
    }

    const id = generateId();
    const now = Date.now();

    await typedDb.learningItems.add({
      ...item,
      id,
      learningKey,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as LearningItem);

    return id;
  },

  async update(id: string, changes: Partial<LearningItem>): Promise<void> {
    const now = Date.now();
    await typedDb.learningItems.update(id, {
      ...changes,
      updatedAt: now,
    });
  },

  async softDelete(id: string): Promise<void> {
    const now = Date.now();
    await typedDb.learningItems.update(id, {
      deleted: true,
      deletedAt: now,
      updatedAt: now,
    });
  },

  async getAll(): Promise<LearningItem[]> {
    return await typedDb.learningItems.filter((i) => !i.deleted).toArray();
  },

  async getById(id: string): Promise<LearningItem | undefined> {
    return await typedDb.learningItems.get(id);
  },

  async getByType(type: LearningItemType): Promise<LearningItem[]> {
    return await typedDb.learningItems
      .where("type")
      .equals(type)
      .filter((i) => !i.deleted)
      .toArray();
  },

  async getByStatus(status: string): Promise<LearningItem[]> {
    return await typedDb.learningItems
      .where("status")
      .equals(status)
      .filter((i) => !i.deleted)
      .toArray();
  },

  async isDuplicate(learningKey: string): Promise<boolean> {
    const existing = await typedDb.learningItems
      .where("learningKey")
      .equals(learningKey)
      .filter((i) => !i.deleted)
      .first();
    return !!existing;
  },

  async getStats(): Promise<LearningStats> {
    const items = await this.getAll();

    const stats: LearningStats = {
      totalItems: items.length,
      completedItems: items.filter(
        (i) =>
          i.status === "completed" ||
          i.status === "passed" ||
          i.status === "watched" ||
          i.status === "read" ||
          i.status === "mastered" ||
          i.status === "solved" ||
          i.status === "done",
      ).length,
      inProgressItems: items.filter(
        (i) =>
          i.status === "in-progress" ||
          i.status === "studying" ||
          i.status === "watching" ||
          i.status === "reading" ||
          i.status === "active",
      ).length,
      byType: {} as Record<
        LearningItemType,
        { total: number; completed: number }
      >,
      totalHoursLearned: 0,
      booksRead: 0,
      coursesCompleted: 0,
      certsPassed: 0,
      videosWatched: 0,
      workshopsAttended: 0,
      skillsActive: 0,
      problemsSolved: 0,
      projectsCompleted: 0,
      researchRead: 0,
    };

    // Initialize byType
    const types: LearningItemType[] = [
      "course",
      "book",
      "certification",
      "video",
      "workshop",
      "skill-practice",
      "drill",
      "project",
      "research",
      "problem-solving",
      "architecture-design",
      "custom",
    ];

    types.forEach((type) => {
      const typeItems = items.filter((i) => i.type === type);
      stats.byType[type] = {
        total: typeItems.length,
        completed: typeItems.filter(
          (i) =>
            i.status === "completed" ||
            i.status === "passed" ||
            i.status === "watched" ||
            i.status === "read" ||
            i.status === "mastered" ||
            i.status === "solved" ||
            i.status === "done",
        ).length,
      };
    });

    // Specific metrics
    stats.totalHoursLearned = items.reduce((acc, i) => {
      if (i.type === "course") return acc + (i.completedHours ?? 0);
      if (i.type === "certification") return acc + (i.studyHours ?? 0);
      return acc;
    }, 0);

    stats.booksRead = items.filter(
      (i) => i.type === "book" && i.status === "completed",
    ).length;
    stats.coursesCompleted = items.filter(
      (i) => i.type === "course" && i.status === "completed",
    ).length;
    stats.certsPassed = items.filter(
      (i) => i.type === "certification" && i.status === "passed",
    ).length;
    stats.videosWatched = items.filter(
      (i) => i.type === "video" && i.status === "watched",
    ).length;
    stats.workshopsAttended = items.filter(
      (i) => i.type === "workshop" && i.status === "attended",
    ).length;
    stats.skillsActive = items.filter(
      (i) => i.type === "skill-practice" && i.status === "active",
    ).length;
    stats.problemsSolved = items.filter(
      (i) => i.type === "problem-solving" && i.status === "solved",
    ).length;
    stats.projectsCompleted = items.filter(
      (i) => i.type === "project" && i.status === "completed",
    ).length;
    stats.researchRead = items.filter(
      (i) => i.type === "research" && i.status === "read",
    ).length;

    return stats;
  },
};
