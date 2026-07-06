import {
  HealthEntry,
  HealthMedicine,
  HealthMedicineLog,
  HealthWorkout,
} from "@/db/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";

/**
 * Health Repository
 * Handles health entries, workouts, medicines and their logs.
 */
export const healthRepo = {
  // =========================
  // Health Entries
  // =========================
  async getEntries(userEmail?: string): Promise<HealthEntry[]> {
    if (userEmail) {
      return await typedDb.healthEntries
        .where("userEmail")
        .equals(userEmail)
        .filter((e) => !e.deleted)
        .toArray();
    }
    return await typedDb.healthEntries.filter((e) => !e.deleted).toArray();
  },

  async createEntry(
    entry: Omit<HealthEntry, "id" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<{ id: string, isDuplicate: boolean }> {
    const id = generateId();
    const now = Date.now();

    const { generateHealthKey } = await import("@/lib/validation/duplicate-checks/health.validator");
    const healthKey = generateHealthKey(
      new Date((entry.createdAt as number) || now).toISOString().split("T")[0],
      entry.type as string
    );

    const existing = await typedDb.healthEntries.where("healthKey").equals(healthKey).first();

    if (existing) {
      // Upsert strategy: update existing record instead of inserting duplicate
      await typedDb.healthEntries.update(existing.id, {
        ...entry,
        updatedAt: now,
      });
      return { id: existing.id, isDuplicate: true };
    }

    await typedDb.healthEntries.add({
      ...entry,
      id,
      healthKey,
      createdAt: (entry.createdAt as number) || now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as HealthEntry);
    return { id, isDuplicate: false };
  },

  async updateEntry(
    id: string,
    updates: Partial<HealthEntry>,
  ): Promise<boolean> {
    const record = await typedDb.healthEntries.get(id);
    if (!record) return false;
    const updated = await typedDb.healthEntries.update(id, {
      ...updates,
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
    return updated > 0;
  },

  async deleteEntry(id: string): Promise<void> {
    const record = await typedDb.healthEntries.get(id);
    if (!record) return;
    await typedDb.healthEntries.update(id, {
      deleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
  },

  // =========================
  // Workouts
  // =========================
  async getWorkouts(userEmail?: string): Promise<HealthWorkout[]> {
    if (userEmail) {
      return await typedDb.healthWorkouts
        .where("userEmail")
        .equals(userEmail)
        .filter((w) => !w.deleted)
        .toArray();
    }
    return await typedDb.healthWorkouts.filter((w) => !w.deleted).toArray();
  },

  async createWorkout(
    workout: Omit<HealthWorkout, "id" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<{ id: string, isDuplicate: boolean }> {
    const id = generateId();
    const now = Date.now();

    const { generateWorkoutKey } = await import("@/lib/validation/duplicate-checks/workout.validator");
    const workoutDate = new Date((workout.createdAt as number) || now).toISOString().split("T")[0];
    const workoutKey = generateWorkoutKey(workoutDate, workout.type as string, workout.name as string);
    const existing = await typedDb.healthWorkouts.where("workoutKey").equals(workoutKey).first();

    if (existing) {
      // Upsert strategy: update existing record instead of inserting duplicate
      await typedDb.healthWorkouts.update(existing.id, {
        ...workout,
        updatedAt: now,
      });
      return { id: existing.id, isDuplicate: true };
    }

    await typedDb.healthWorkouts.add({
      ...workout,
      id,
      workoutKey,
      createdAt: (workout.createdAt as number) || now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as HealthWorkout);
    return { id, isDuplicate: false };
  },

  async updateWorkout(
    id: string,
    updates: Partial<HealthWorkout>,
  ): Promise<boolean> {
    const record = await typedDb.healthWorkouts.get(id);
    if (!record) return false;
    const updated = await typedDb.healthWorkouts.update(id, {
      ...updates,
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
    return updated > 0;
  },

  async deleteWorkout(id: string): Promise<void> {
    const record = await typedDb.healthWorkouts.get(id);
    if (!record) return;
    await typedDb.healthWorkouts.update(id, {
      deleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
      syncStatus: "pending",
    });
  },

  // =========================
  // Medicines
  // =========================
  async getMedicines(userEmail?: string): Promise<HealthMedicine[]> {
    if (userEmail) {
      return await typedDb.healthMedicines
        .where("userEmail")
        .equals(userEmail)
        .filter((m) => !m.deleted)
        .toArray();
    }
    return await typedDb.healthMedicines.filter((m) => !m.deleted).toArray();
  },

  async getMedicineById(id: string): Promise<HealthMedicine | undefined> {
    return await typedDb.healthMedicines.get(id);
  },

  async createMedicine(
    medicine: Omit<HealthMedicine, "id" | "createdAt" | "updatedAt" | "deleted" | "deletedAt" | "sourceDevice" | "syncVersion">,
  ): Promise<string> {
    const id = generateId();
    await typedDb.healthMedicines.add({
      ...medicine,
      id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deleted: false,
      sourceDevice: "local",
      syncVersion: 1,
    } as HealthMedicine);
    return id;
  },

  async updateMedicine(
    id: string,
    updates: Partial<HealthMedicine>,
  ): Promise<boolean> {
    const updated = await typedDb.healthMedicines.update(id, updates);
    return updated > 0;
  },

  async deleteMedicine(id: string): Promise<void> {
    const record = await typedDb.healthMedicines.get(id);
    if (record) {
      await typedDb.healthMedicines.update(id, {
        deleted: true,
        deletedAt: Date.now(),
        updatedAt: Date.now(),
        syncVersion: (record.syncVersion ?? 0) + 1,
        syncStatus: "pending",
      });
    }
    // Soft-delete all associated logs
    const logs = await typedDb.healthMedicineLogs
      .where("medicineId")
      .equals(id)
      .toArray();
    const now = Date.now();
    await Promise.all(
      logs.map((log) =>
        typedDb.healthMedicineLogs.update(log.id, {
          deleted: true,
          deletedAt: now,
          updatedAt: now,
          syncVersion: (log.syncVersion ?? 0) + 1,
          syncStatus: "pending",
        }),
      ),
    );
  },

  // =========================
  // Medicine Logs
  // =========================
  async getLogs(userEmail?: string): Promise<HealthMedicineLog[]> {
    if (userEmail) {
      return await typedDb.healthMedicineLogs
        .where("userEmail")
        .equals(userEmail)
        .filter((l) => !l.deleted)
        .toArray();
    }
    return await typedDb.healthMedicineLogs.filter((l) => !l.deleted).toArray();
  },

  async logMedicine(
    log: Omit<HealthMedicineLog, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<string> {
    const id = generateId();
    const now = Date.now();
    await typedDb.healthMedicineLogs.add({
      ...log,
      id,
      takenAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as HealthMedicineLog);
    return id;
  },

  async unlogMedicine(
    userEmail: string,
    medicineId: string,
    scheduledDate: string,
  ): Promise<void> {
    const logs = await typedDb.healthMedicineLogs
      .where("userEmail")
      .equals(userEmail)
      .and(
        (l: HealthMedicineLog) =>
          l.medicineId === medicineId && l.scheduledDate === scheduledDate,
      )
      .toArray();

    await Promise.all(
      logs.map((l: HealthMedicineLog) =>
        typedDb.healthMedicineLogs.delete(l.id!),
      ),
    );
  },
};
