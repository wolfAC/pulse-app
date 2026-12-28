import type { ParsedWorkDay } from "@/features/performance/utils/work-history";
import type { WorkSchedule } from "@/lib/prefs/types";
import { fromLocalDateKey } from "@/utils/date-key";

import { typedDb } from "../db/dexie";
import type { WorkDay } from "../db/types";

/**
 * Work History Repository
 * Imported git and ticket history, one row per user per date.
 */
export const workHistoryRepo = {
  async getDays(userEmail: string): Promise<WorkDay[]> {
    const days = await typedDb.workDays
      .where("userEmail")
      .equals(userEmail)
      .filter((d) => !d.deleted)
      .toArray();
    return days.sort((a, b) => b.date.localeCompare(a.date));
  },

  /** Saves the imported days; a date that was imported before is replaced. */
  async saveDays(userEmail: string, days: ParsedWorkDay[], schedule: WorkSchedule): Promise<number> {
    const now = Date.now();
    await typedDb.transaction("rw", typedDb.workDays, async () => {
      const ids = days.map((d) => `${userEmail}_${d.date}`);
      const existing = await typedDb.workDays.bulkGet(ids);
      await typedDb.workDays.bulkPut(
        days.map((day, i): WorkDay => {
          const weekday = new Date(fromLocalDateKey(day.date)).getDay();
          return {
            ...day,
            id: ids[i],
            userEmail,
            scheduledHours: schedule.weekdays.includes(weekday) ? schedule.dailyHours : 0,
            createdAt: existing[i]?.createdAt ?? now,
            updatedAt: now,
            deleted: false,
            sourceDevice: "web",
            syncVersion: (existing[i]?.syncVersion ?? 0) + 1,
          };
        }),
      );
    });
    return days.length;
  },
};
