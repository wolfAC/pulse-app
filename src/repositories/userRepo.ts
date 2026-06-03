import { User } from "@/db/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";

/**
 * User Repository
 * Handles user profile and security settings.
 */
export const userRepo = {
  async getUser(email: string): Promise<User | undefined> {
    return await typedDb.users.where("email").equals(email.toLowerCase()).first();
  },

  async getAllUsers(): Promise<User[]> {
    return await typedDb.users.toArray();
  },

  async updateProfile(email: string, updates: Partial<User>): Promise<boolean> {
    const normalizedEmail = email.toLowerCase();
    const user = await this.getUser(normalizedEmail);
    if (user) {
      const updated = await typedDb.users.update(user.id, {
        ...updates,
        email: normalizedEmail,
        updatedAt: new Date().toISOString(),
      });
      return updated > 0;
    } else {
      // Create user if not exists
      const id = generateId();
      await typedDb.users.add({
        id,
        email: normalizedEmail,
        name: updates.name || "",
        pin: updates.pin || "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...updates,
      });
      return true;
    }
  },

  async updatePin(email: string, pin: string): Promise<boolean> {
    const user = await this.getUser(email);
    if (user) {
      const updated = await typedDb.users.update(user.id!, {
        pin,
        updatedAt: new Date().toISOString(),
      });
      return updated > 0;
    }
    return false;
  },
};
