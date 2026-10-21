import { SyncableEntity } from "@/db/base/syncable";

export type HabitFrequency = 'daily' | 'weekly' | 'custom';

export interface Habit extends SyncableEntity {
  id: string;
  userEmail: string;
  name: string;
  description?: string;
  frequency: HabitFrequency;
  frequencyDays?: number[]; // [0,1,2,3,4,5,6] where 0 = Sunday
  targetPerWeek?: number;
  reminderTime?: string; // HH:mm format
  color?: string;
  icon?: string;
  streak: number;
  longestStreak: number;
  totalCheckIns: number;
  startDate: number; // epoch ms
  isArchived: boolean;
  habitKey: string; // dedup key: sha of name+frequency+startDate
  context?: "work" | "personal";
}

export interface HabitCheckIn extends SyncableEntity {
  id: string;
  habitId: string;
  date: number; // epoch ms, start of day
  note?: string;
}

export type NewHabit = Omit<Habit, 'id' | 'createdAt' | 'updatedAt' | 'deleted' | 'deletedAt' | 'sourceDevice' | 'syncVersion' | 'streak' | 'longestStreak' | 'totalCheckIns' | 'habitKey'> & {
  startDate?: number;
  isArchived?: boolean;
};

export type HabitInput = NewHabit;
