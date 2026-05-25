import {
  HealthEntry,
  HealthMedicine,
  HealthMedicineLog,
  HealthWorkout,
} from "@/db/types";
import { typedDb } from "../db/dexie";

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

  async createEntry(entry: Omit<HealthEntry, "id">): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.healthEntries.add({
      ...entry,
      id,
      createdAt: entry.createdAt || new Date().toISOString(),
    });
    return id;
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

  async createWorkout(workout: Omit<HealthWorkout, "id">): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.healthWorkouts.add({
      ...workout,
      id,
      createdAt: workout.createdAt || new Date().toISOString(),
    });
    return id;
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

  async createMedicine(
    medicine: Omit<HealthMedicine, "id" | "createdAt">,
  ): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.healthMedicines.add({
      ...medicine,
      id,
      createdAt: new Date().toISOString(),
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

  async logMedicine(log: Omit<HealthMedicineLog, "id">): Promise<string> {
    const id = crypto.randomUUID();
    await typedDb.healthMedicineLogs.add({
      ...log,
      id,
    });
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
