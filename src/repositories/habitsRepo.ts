import { typedDb } from "@/db/dexie";
import { Habit, HabitCheckIn, NewHabit } from "@/features/habits/types";
import { generateId } from "@/lib/utils";

const ONE_DAY_MS = 86400000;
const ONE_WEEK_MS = 7 * ONE_DAY_MS;

function getDayStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getWeekStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay()); // back to Sunday (0 = Sunday)
  return d.getTime();
}

function calculateWeeklyStreak(sortedDates: number[]): number {
  const weekStarts = new Set(sortedDates.map((d) => getWeekStart(d)));
  const todayWeekStart = getWeekStart(Date.now());

  // If this week has no check-in yet, it's still in progress rather than a
  // broken streak — start counting from last week instead.
  let cursor = weekStarts.has(todayWeekStart)
    ? todayWeekStart
    : todayWeekStart - ONE_WEEK_MS;

  let streak = 0;
  while (weekStarts.has(cursor)) {
    streak++;
    cursor -= ONE_WEEK_MS;
  }
  return streak;
}

function calculateCustomStreak(
  sortedDates: number[],
  frequencyDays: number[],
): number {
  const checkInDates = new Set(sortedDates);
  const scheduledDays = new Set(frequencyDays);
  const todayStart = getDayStart(Date.now());

  let cursor = todayStart;
  let streak = 0;

  while (true) {
    const weekday = new Date(cursor).getDay();
    if (!scheduledDays.has(weekday)) {
      // Not a scheduled day — doesn't count for or against the streak.
      cursor -= ONE_DAY_MS;
      continue;
    }

    if (checkInDates.has(cursor)) {
      streak++;
      cursor -= ONE_DAY_MS;
      continue;
    }

    if (cursor === todayStart) {
      // Today is scheduled but not checked in yet — today isn't over, so
      // don't break the streak; resume from the previous scheduled day.
      cursor -= ONE_DAY_MS;
      continue;
    }

    break;
  }

  return streak;
}

export const habitsRepo = {
  async add(habitData: NewHabit): Promise<string> {
    const habitKey =
      `${habitData.name}-${habitData.frequency}-${habitData.startDate || 0}`.toLowerCase();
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

    await typedDb.habits.add(habit);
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

  async getAll(userEmail?: string): Promise<Habit[]> {
    if (userEmail) {
      return await typedDb.habits
        .where("userEmail")
        .equals(userEmail)
        .filter((h) => !h.deleted)
        .toArray();
    }
    const results = await typedDb.habits.filter((h) => !h.deleted).toArray();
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

    // Only one check-in per habit and day can exist, so one that was undone is brought back.
    const existing = await typedDb.habitCheckIns
      .where("[habitId+date]")
      .equals([habitId, date])
      .first();
    if (existing?.deleted) {
      await typedDb.habitCheckIns.update(existing.id, {
        note: checkIn.note,
        deleted: false,
        deletedAt: undefined,
        updatedAt: now,
      });
    } else {
      await typedDb.habitCheckIns.add(checkIn);
    }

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
      const now = Date.now();
      await typedDb.habitCheckIns.update(actualCheckIn.id, {
        deleted: true,
        deletedAt: now,
        updatedAt: now, // Drive sync only carries records changed since the last sync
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

  async getCheckIns(
    habitId: string,
    from?: number,
    to?: number,
  ): Promise<HabitCheckIn[]> {
    const query = typedDb.habitCheckIns.where("habitId").equals(habitId);

    if (from && to) {
      const all = await query.toArray();
      return all.filter((c) => c.date >= from && c.date <= to && !c.deleted);
    }

    const results = await query.toArray();
    return results.filter((c) => !c.deleted);
  },

  async getCheckInsForDate(date: number): Promise<HabitCheckIn[]> {
    const results = await typedDb.habitCheckIns.where("date").equals(date).toArray();
    return results.filter((c) => !c.deleted);
  },

  async calculateStreak(habitId: string): Promise<number> {
    const checkIns = await this.getCheckIns(habitId);
    if (checkIns.length === 0) return 0;

    const sortedDates = checkIns.map((c) => c.date).sort((a, b) => b - a);

    const habit = await typedDb.habits.get(habitId);
    if (!habit) return 0;

    const frequency = habit.frequency;
    let streak: number;

    if (frequency === "daily") {
      let lastDate = sortedDates[0];
      streak = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const diff = lastDate - sortedDates[i];
        if (diff === 86400000) {
          // 24h
          streak++;
          lastDate = sortedDates[i];
        } else if (diff > 86400000) {
          break;
        }
      }
    } else if (frequency === "weekly") {
      streak = calculateWeeklyStreak(sortedDates);
    } else if (habit.frequencyDays && habit.frequencyDays.length > 0) {
      // frequency === "custom" with scheduled days configured
      streak = calculateCustomStreak(sortedDates, habit.frequencyDays);
    } else {
      // custom with no scheduled days configured — nothing better to compute against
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
    const now = Date.now();
    await typedDb.transaction(
      "rw",
      typedDb.habits,
      typedDb.habitCheckIns,
      async () => {
        await typedDb.habits.update(id, { deleted: true, deletedAt: now });
        const checkIns = await typedDb.habitCheckIns
          .where("habitId")
          .equals(id)
          .toArray();
        await Promise.all(
          checkIns.map((c) =>
            typedDb.habitCheckIns.update(c.id, {
              deleted: true,
              deletedAt: now,
            }),
          ),
        );
      },
    );
  },
};
