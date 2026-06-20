# Goals Feature

## Overview
The Goals feature allows users to set, track, and manage their personal aspirations and daily habits. It provides a structured way to break down large ambitions into manageable milestones and tasks, while also supporting recurring daily habits.

## Core Components
- **Goals Tracker**: The primary management view. It allows users to filter goals by status (Active, Completed, All) and toggle between Grid and List views.
- **Goal Card**: A summary view of an individual goal, displaying its title, description, a progress bar, priority level, and due date.
- **Goal Dialog**: A unified modal used for both creating new goals and editing existing ones. It features a tabbed interface:
    - **Details Tab**: For basic information, including a toggle between "Goal" and "Daily Habit" modes.
    - **Progress Tab**: Available for regular goals, allowing the management of milestones and tasks.
- **Delete Confirmation**: An `AlertDialog` used to prevent accidental deletion of goals.

## Goal Types
- **Standard Goals**: Defined by a title, description, priority, and a specific due date. Progress is calculated based on the completion of associated milestones and tasks.
- **Daily Habits**: Focused on consistency rather than a deadline. They track daily completion dates to maintain streaks.

## Data Model

`Goal` extends `SyncableEntity` (defined in `src/db/entities.ts`):

```ts
export interface Goal extends SyncableEntity {
  userEmail: string;
  title: string;
  normalizedTitle?: string;   // duplicate-prevention key; set by goalsRepo
  description: string;
  priority: "low" | "medium" | "high";
  status: "active" | "completed" | "abandoned";
  progress: number;
  dueDate?: string;           // ISO date string "YYYY-MM-DD"
  milestones?: Milestone[];
  tasks?: Task[];
}
```

`SyncableEntity` supplies: `id`, `createdAt`, `updatedAt`, `deletedAt`, `deleted`, `sourceDevice`, `syncVersion`, `syncStatus`.

All timestamps (`createdAt`, `updatedAt`, `deletedAt`) are epoch milliseconds (`number`).

## Repository API (`goalsRepo`)

Source: `src/repositories/goalsRepo.ts`

### Outcome Goals

| Method | Signature | Notes |
|--------|-----------|-------|
| `getGoals` | `(userEmail?: string) => Promise<Goal[]>` | Filters `!g.deleted` — soft-deleted records are excluded |
| `createGoal` | `(goal: Omit<Goal, "id" \| "createdAt" \| "updatedAt" \| "deleted" \| "sourceDevice" \| "syncVersion">) => Promise<{ id: string, isDuplicate: boolean }>` | Normalises `title` → `normalizedTitle`; upserts on duplicate |
| `updateGoal` | `(id: string, updates: Partial<Goal> \| Partial<GoalFeatureType>) => Promise<boolean>` | Re-normalises `normalizedTitle` when `title` is included |
| `deleteGoal` | `(id: string) => Promise<void>` | **Soft-delete**: sets `deleted: true`, `deletedAt`, bumps `syncVersion`, marks `syncStatus: "pending"` |

### Savings Goals

| Method | Signature | Notes |
|--------|-----------|-------|
| `getSavingsGoals` | `(userEmail?: string) => Promise<SavingsGoal[]>` | Filters `!g.deleted` |
| `createSavingsGoal` | `(goal: Omit<SavingsGoal, …>) => Promise<{ id: string, isDuplicate: boolean }>` | Same upsert/normalise pattern as `createGoal` |
| `updateSavingsGoal` | `(id: string, updates: Partial<SavingsGoal>) => Promise<boolean>` | Re-normalises on title change |
| `deleteSavingsGoal` | `(id: string) => Promise<void>` | Soft-delete |

> **Stale names in older code**: The context previously referenced `createSavingsGoal`/`updateSavingsGoal`/`deleteSavingsGoal` for outcome goals. Those methods are for the `savingsGoals` table only. Outcome goals use `createGoal` / `updateGoal` / `deleteGoal`.

## Duplicate Prevention

`normalizedTitle` is the deduplication key. On `createGoal`/`createSavingsGoal`, `normalizeText(goal.title)` is written to `normalizedTitle`. Before inserting, the repo queries `typedDb.goals.where("normalizedTitle").equals(normalizedTitle).and(g => g.userEmail === goal.userEmail)`. If a match exists the record is updated in place and `{ isDuplicate: true }` is returned; otherwise a new record is inserted.

## User Flow & CRUD Operations
- **Creating a Goal**:
    1. User clicks "Create Goal" in the `GoalsTracker`.
    2. `GoalDialog` opens in "Create" mode (intercepted route or direct route `/goals/goal/add`).
    3. User fills in details and optionally adds milestones/tasks.
    4. Data is persisted via `goalsRepo.createGoal`.
- **Editing a Goal**:
    1. User clicks a `GoalCard` or the edit icon.
    2. `GoalDialog` opens in "Edit" mode (intercepted route or direct route `/goals/goal/edit/[id]`), pre-populated with the goal's current data.
    3. User modifies details or updates progress (checking off tasks/milestones).
    4. Data is updated via `goalsRepo.updateGoal`.
- **Deleting a Goal**:
    1. User clicks the trash icon on a `GoalCard`.
    2. `AlertDialog` prompts for confirmation.
    3. `goalsRepo.deleteGoal` performs a **soft-delete** (sets `deleted: true`). The record is never physically removed from IndexedDB.
- **Tracking Habits**:
    - Users can mark habits as completed for specific dates via `goalsRepo.updateGoal`, which toggles the completion status for that day.

## Technical Implementation

### State Management
Managed via Dexie.js (IndexedDB). The `typedDb.goals` table is indexed on `id`, `userEmail`, and `normalizedTitle`.

### Progress Calculation
For standard goals, progress is automatically computed as:
`((completedMilestones + completedTasks) / (totalMilestones + totalTasks)) * 100`

### Reminder System Integration
`src/lib/notifications/reminder-worker-manager.ts` calls `goalsRepo.getGoals(userEmail)` when computing upcoming reminders. It maps goals to reminder candidates via `{ id, title, dueDate, status, kind: "goal" }` and checks for approaching deadlines.

### Analytics Integration
`src/lib/analytics/analytics.worker.ts` exposes a `computeGoals` function that is invoked as part of the `COMPUTE_ALL` message handler. It receives `goals: Goal[]` directly in the payload and returns:

```ts
{
  total, completed, inProgress, overdue,
  completionRate,        // (completed / total) * 100
  nearingDeadline,       // titles of goals due within 7 days
  insights,              // string[]
}
```

The result is stored in `typedDb.analyticsCache` under the key **`gol_${userEmail}`** (not `perf_`). The performance score (`per_${userEmail}`) is computed separately by `computePerformance`, which is driven by `Review` records, not goals directly.
