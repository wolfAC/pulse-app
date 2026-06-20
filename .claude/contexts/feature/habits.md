# Habits Tracker Context

## Overview
The Habits tracker allows users to define daily habits, mark them as completed (check-ins), and track their consistency over time via streaks and a weekly grid.

## Key Features
- **Habit Management**: Create, edit, and archive habits.
- **Check-in System**: Quick check-in buttons and a weekly grid for visual tracking of consistency.
- **Streak Tracking**: Automatic calculation of current and longest streaks for each habit.
- **Archiving**: Ability to archive habits (via `isArchived` flag) without deleting their history.

## Data Model
- **Tables**:
    - `habits`: Stores habit definitions. Schema: `"id, habitKey, isArchived, deleted, userEmail"`. Both `Habit` and `HabitCheckIn` extend `SyncableEntity` (from `@/db/base/syncable`).
    - `habitCheckIns`: Stores daily completion records. Schema: `"id, habitId, date, &[habitId+date], userEmail"`. The `&[habitId+date]` is a unique compound index added in **schema v7** to prevent duplicate check-ins for the same habit on the same day. The v7 upgrade migration also de-duped any existing duplicates (keeping the lowest `createdAt`).

- **`Habit` type fields**: `id`, `userEmail`, `name`, `description?`, `frequency` (`'daily' | 'weekly' | 'custom'`), `frequencyDays?` (array of 0–6, where 0 = Sunday), `targetPerWeek?`, `reminderTime?` (HH:mm), `color?`, `icon?`, `streak`, `longestStreak`, `totalCheckIns`, `startDate` (epoch ms), `isArchived`, `habitKey` (dedup key: `name-frequency-startDate` lowercased).
- **`HabitCheckIn` type fields**: `id`, `habitId`, `date` (epoch ms, start of day), `note?`.

- **Business Keys**: `habitsRepo.add` derives `habitKey` as `` `${name}-${frequency}-${startDate || 0}`.toLowerCase() `` and calls `isDuplicates(habitKey)` before inserting to prevent duplicate habit creation.

## Key Components
- `HabitsTracker`: The main feature screen.
- `HabitWeeklyGrid`: Visual representation of habit completion for the current/previous weeks.
- `HabitCheckInButton`: Interface for marking a habit as complete for the day.
- `HabitDialog`: Modal for creating and editing habits (follows the Inner/Wrapper pattern — `HabitDialogInner` is keyed on `habit?.id ?? "new"` via the `HabitDialog` wrapper to ensure state resets on entity change). Uses `react-hook-form` with `zodResolver(habitSchema)`.
- `HabitStats`: Displays streak and completion metrics.
- `HabitStreakBadge`: UI component showing the current streak.

## HabitDialog Details
- Fields: `name`, `description`, `frequency` (Daily/Weekly/Custom Days), `reminderTime`, `color` (5 preset colors), `frequencyDays` (checkbox grid shown when frequency is `"custom"`), and `isArchived`.
- **Archive Habit checkbox**: Rendered as a native `<label>` element wrapping both a `<Checkbox id="isArchived">` and a `<span>` — this pattern (label wrapping both elements) ensures correct click-target alignment without needing `htmlFor`/`id` wiring on the label itself.
- Submit button label: "Create Habit" (new) or "Save Changes" (edit). Disabled while `!isValid || isSubmitting`.

## Logic & Repositories (`habitsRepo.ts`)
- **Soft-delete enforced**: `getAll` filters `!h.deleted`; `undoCheckIn` sets `deleted: true` on the check-in record rather than physically deleting it. `softDelete` sets `deleted: true, deletedAt: Date.now()` on the habit.
- **`checkIn`**: Inserts a new `HabitCheckIn` then recalculates and writes `streak`, `longestStreak`, and `totalCheckIns` back onto the `Habit` row.
- **`undoCheckIn`**: Looks up the check-in via the `[habitId+date]` compound index (`.where("[habitId+date]").equals([habitId, date])`), soft-deletes it, then recalculates streak.
- **`calculateStreak`**: For `daily` frequency: iterates sorted dates backward, counting consecutive 24 h gaps (86 400 000 ms). For all other frequencies: returns total non-deleted check-in count.
- **`archive`**: Delegates to `update(id, { isArchived: true })`.

## Analytics
- **Worker**: `computeHabits` in `src/lib/analytics/analytics.worker.ts` computes habits analytics from raw `habits` and `habitCheckIns` payloads.
- **Computed metrics**: `completionRateThisWeek` (ratio of actual check-ins to expected check-ins across active habits in the current week) and `longestCurrentStreak` (highest active daily streak across all non-archived habits). These were previously hardcoded to `0` before the fix.
- **Cache key**: Analytics results are stored and retrieved with the key prefix `hab_` — specifically `hab_${userEmail}` (e.g., in `analytics-worker-manager.ts` and `useAnalytics.ts`).

## Related Contexts
- [[goals]] (Habits are part of the broader goal-setting and consistency system)
- [[performance]] (Habit consistency feeds into overall performance scores)
