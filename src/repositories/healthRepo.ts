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
        .toArray();
    }
    return await typedDb.healthEntries.toArray();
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

  // =========================
  // Workouts
  // =========================
  async getWorkouts(userEmail?: string): Promise<HealthWorkout[]> {
    if (userEmail) {
      return await typedDb.healthWorkouts
        .where("userEmail")
        .equals(userEmail)
        .toArray();
    }
    return await typedDb.healthWorkouts.toArray();
  },

  async createWorkout(
    workout: Omit<HealthWorkout, "id" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<{ id: string, isDuplicate: boolean }> {
    const id = generateId();
    const now = Date.now();

    const { generateWorkoutKey } = await import("@/lib/validation/duplicate-checks/workout.validator");
    const workoutDate = new Date((workout.createdAt as number) || now).toISOString().split("T")[0];
    const workoutKey = generateWorkoutKey(workoutDate, workout.type as string, workout.name);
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

  async deleteWorkout(id: string): Promise<void> {
    return await typedDb.healthWorkouts.delete(id);
  },

  // =========================
  // Medicines
  // =========================
  async getMedicines(userEmail?: string): Promise<HealthMedicine[]> {
    if (userEmail) {
      return await typedDb.healthMedicines
        .where("userEmail")
        .equals(userEmail)
        .toArray();
    }
    return await typedDb.healthMedicines.toArray();
  },

  async getMedicineById(id: string): Promise<HealthMedicine | undefined> {
    return await typedDb.healthMedicines.get(id);
  },

  async createMedicine(
    medicine: Omit<HealthMedicine, "id" | "createdAt">,
  ): Promise<string> {
    const id = generateId();
    await typedDb.healthMedicines.add({
      ...medicine,
      id,
      createdAt: Date.now(),
    });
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
    await typedDb.healthMedicines.delete(id);
    await typedDb.healthMedicineLogs.where("medicineId").equals(id).delete();
  },

  // =========================
  // Medicine Logs
  // =========================
  async getLogs(userEmail?: string): Promise<HealthMedicineLog[]> {
    if (userEmail) {
      return await typedDb.healthMedicineLogs
        .where("userEmail")
        .equals(userEmail)
        .toArray();
    }
    return await typedDb.healthMedicineLogs.toArray();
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
