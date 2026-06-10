# Habits Tracker Context

## Overview
The Habits tracker allows users to define daily habits, mark them as completed (check-ins), and track their consistency over time via streaks and a weekly grid.

## Key Features
- **Habit Management**: Create, edit, and archive habits.
- **Check-in System**: Quick check-in buttons and a weekly grid for visual tracking of consistency.
- **Streak Tracking**: Automatic calculation of current and longest streaks for each habit.
- **Archiving**: Ability to archive habits without deleting their history.

## Data Model
- **Tables**:
    - `habits`: Stores habit definitions (`id`, `title`, `description`, `color`, `createdAt`, `updatedAt`, `deletedAt`, `isArchived`, `normalizedTitle`).
    - `habitCheckIns`: Stores daily completion records (`id`, `habitId`, `date`, `createdAt`).
- **Business Keys**: Uses `normalizedTitle` in `habitsRepo.ts` to prevent duplicate habit creation.

## Key Components
- `HabitsTracker`: The main feature screen.
- `HabitWeeklyGrid`: Visual representation of habit completion for the current/previous weeks.
- `HabitCheckInButton`: Interface for marking a habit as complete for the day.
- `HabitDialog`: Modal for creating and editing habits (following the Inner/Wrapper pattern).
- `HabitStats`: Displays streak and completion metrics.
- `HabitStreakBadge`: UI component showing the current streak.

## Logic & Repositories
- **`habitsRepo.ts`**: Handles CRUD operations for habits and check-ins.
- **Streak Logic**: Calculated by iterating backward from the current date through the `habitCheckIns` table.
- **Casting**: Uses feature-specific unions for type safety when interacting with Dexie.

## Related Contexts
- [[goals]] (Habits are part of the broader goal-setting and consistency system)
- [[performance]] (Habit consistency feeds into overall performance scores)
