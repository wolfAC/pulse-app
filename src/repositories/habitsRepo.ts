import { typedDb } from "@/db/dexie";
import { Habit, HabitCheckIn, NewHabit } from "@/features/habits/types";
import { SyncableEntity } from "@/db/base/syncable";
import { generateId } from "@/lib/utils";

export const habitsRepo = {
  async add(habitData: NewHabit): Promise<string> {
    const habitKey = `${habitData.name}-${habitData.frequency}-${habitData.startDate || 0}`.toLowerCase();
    console.log("[habitsRepo.add] Generating key:", habitKey);
    const exists = await this.isDuplicates(habitKey);
    if (exists) {
      console.warn("[habitsRepo.add] Duplicate habit found:", habitKey);
      throw new Error(`Habit with key ${habitKey} already exists.`);
    }

    const id = generateId();
    const now = Date.now();

    const habit: Habit = {
      ...habitData,
      id,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web", // Default to web for now
      syncVersion: 1,
      streak: 0,
      longestStreak: 0,
      totalCheckIns: 0,
      isArchived: habitData.isArchived ?? false,
      habitKey,
    } as Habit;

    console.log("[habitsRepo.add] Adding habit to DB:", id, habit);
    await typedDb.habits.add(habit);
    console.log("[habitsRepo.add] Habit successfully added:", id);
    return id;
  },

  async update(id: string, changes: Partial<Habit>): Promise<void> {
    const now = Date.now();
    await typedDb.habits.update(id, {
      ...changes,
      updatedAt: now,
    });
  },

  async archive(id: string): Promise<void> {
    await this.update(id, { isArchived: true });
  },

  async getAll(): Promise<Habit[]> {
    console.log("[habitsRepo.getAll] Fetching all habits...");
    const results = await typedDb.habits
      .filter((h) => h.deleted === false || h.deleted === 0)
      .toArray();
    console.log(`[habitsRepo.getAll] Found ${results.length} habits`, results);
    return results;
  },

  async getById(id: string): Promise<Habit | undefined> {
    return await typedDb.habits.get(id);
  },

  async checkIn(habitId: string, date: number, note?: string): Promise<void> {
    const id = generateId();
    const now = Date.now();

    const checkIn: HabitCheckIn = {
      id,
      habitId,
      date,
      note: note || "",
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    };

    await typedDb.habitCheckIns.add(checkIn);

    // Update habit stats
    const habit = await typedDb.habits.get(habitId);
    if (habit) {
      const streak = await this.calculateStreak(habitId);
      await typedDb.habits.update(habitId, {
        streak,
        longestStreak: Math.max(habit.longestStreak, streak),
        totalCheckIns: habit.totalCheckIns + 1,
        updatedAt: now,
      });
    }
  },

  async undoCheckIn(habitId: string, date: number): Promise<void> {
    const actualCheckIn = await typedDb.habitCheckIns
      .where("[habitId+date]")
      .equals([habitId, date])
      .first();

    if (actualCheckIn) {
      await typedDb.habitCheckIns.update(actualCheckIn.id, {
        deleted: true,
        deletedAt: Date.now(),
      });

      // Recalculate streak
      const streak = await this.calculateStreak(habitId);
      const habit = await typedDb.habits.get(habitId);
      await typedDb.habits.update(habitId, {
        streak,
        totalCheckIns: (habit?.totalCheckIns || 0) - 1,
        updatedAt: Date.now(),
      });
    }
  },

  async getCheckIns(habitId: string, from?: number, to?: number): Promise<HabitCheckIn[]> {
    const query = typedDb.habitCheckIns.where("habitId").equals(habitId);

    if (from && to) {
      const all = await query.toArray();
      return all.filter(c => c.date >= from && c.date <= to && !c.deleted);
    }

    const results = await query.toArray();
    return results.filter(c => !c.deleted);
  },

  async calculateStreak(habitId: string): Promise<number> {
    const checkIns = await this.getCheckIns(habitId);
    if (checkIns.length === 0) return 0;

    const sortedDates = checkIns
      .map(c => c.date)
      .sort((a, b) => b - a);

    const habit = await typedDb.habits.get(habitId);
    if (!habit) return 0;

    const frequency = habit.frequency;
    let streak: number;

    if (frequency === 'daily') {
      let lastDate = sortedDates[0];
      streak = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const diff = lastDate - sortedDates[i];
        if (diff === 86400000) { // 24h
          streak++;
          lastDate = sortedDates[i];
        } else if (diff > 86400000) {
          break;
        }
      }
    } else {
      streak = checkIns.length;
    }

    return streak;
  },

  async isDuplicates(habitKey: string): Promise<boolean> {
    const count = await typedDb.habits
      .where("habitKey")
      .equals(habitKey)
      .count();
    return count > 0;
  },

  async softDelete(id: string): Promise<void> {
    await typedDb.habits.update(id, {
      deleted: true,
      deletedAt: Date.now(),
    });
  },
};
