# Health Feature

## Overview
The Health feature provides a comprehensive suite for monitoring physical well-being. It allows users to log vital health metrics (sleep, water, weight, heart rate, etc.), track exercise sessions (workouts), and manage medication schedules with per-dose logging.

## Feature Folder
`src/features/health/`

## Data Layer

### Repository
All database access goes through `src/repositories/healthRepo.ts` — the `healthRepo` object. There is no Redux slice or dispatched actions for health data. State is read reactively via Dexie's `useLiveQuery`.

### Dexie Tables
| Table | Type | Purpose |
|---|---|---|
| `healthEntries` | `HealthEntry` | Quantitative health metric logs (sleep, steps, calories, water, heart rate, weight) |
| `healthWorkouts` | `HealthWorkout` | Exercise session logs |
| `healthMedicines` | `HealthMedicine` | Medication schedule definitions |
| `healthMedicineLogs` | `HealthMedicineLog` | Per-dose intake records |

### Types
Defined in `src/db/types.ts`. All four types implement `SyncableEntity`:
- `HealthEntry`
- `HealthWorkout`
- `HealthMedicine` (extends `SyncableEntity` — recently fixed, was previously missing the base interface)
- `HealthMedicineLog`

## Repository API (`healthRepo`)

### Health Entries
- `getEntries(userEmail?)` — returns all non-deleted entries, optionally filtered by user
- `createEntry(entry)` — adds a new health metric log; uses `healthKey` (derived from date + metric type) for duplicate detection; upserts on collision; returns `{ id, isDuplicate }`

### Workouts
- `getWorkouts(userEmail?)` — returns all non-deleted workouts, optionally filtered by user
- `createWorkout(workout)` — adds a new workout; uses `workoutKey` (derived from date + workout type + name) for duplicate detection; upserts on collision; returns `{ id, isDuplicate }`
- `deleteWorkout(id)` — soft-deletes a workout (sets `deleted: true`, bumps `syncVersion`, marks `syncStatus: "pending"`)

### Medicines
- `getMedicines(userEmail?)` — returns all non-deleted medicines
- `getMedicineById(id)` — returns a single medicine record
- `createMedicine(medicine)` — creates a new medication schedule; returns `id`
- `updateMedicine(id, updates)` — partial update; returns `boolean` indicating success
- `deleteMedicine(id)` — soft-deletes the medicine and **also soft-deletes all associated `healthMedicineLogs`** in a single operation

### Medicine Logs
- `getLogs(userEmail?)` — returns all non-deleted dose logs
- `logMedicine(log)` — records a dose as taken; stamps `takenAt` with `Date.now()`; returns `id`
- `unlogMedicine(userEmail, medicineId, scheduledDate)` — hard-deletes all dose logs matching the given medicine and scheduled date (used to undo a "taken" mark)

## Duplicate Prevention
- **Health entries**: `healthKey` is generated from `(date, type)` via `generateHealthKey` in `src/lib/validation/duplicate-checks/health.validator.ts`. On collision, the existing record is updated (upsert).
- **Workouts**: `workoutKey` is generated from `(date, type, name)` via `generateWorkoutKey` in `src/lib/validation/duplicate-checks/workout.validator.ts`. On collision, the existing record is updated (upsert).

## Soft-Delete Pattern
All deletes are soft: `deleted: true`, `deletedAt: epoch ms`, `updatedAt: epoch ms`, `syncVersion` incremented, `syncStatus: "pending"`. Queries always filter `!e.deleted`. Exception: `unlogMedicine` performs a hard-delete of dose log rows.

## Timestamps
All timestamps (`createdAt`, `updatedAt`, `deletedAt`, `takenAt`) are stored as epoch milliseconds (`number`).

## Analytics Integration
Health data flows into the analytics worker via `computeHealth`, which reads from the health tables and writes a `hlt_` cache entry. This powers trend calculations and the health score visible on the dashboard.

## Health Metrics Tracked
- **Sleep** — hours
- **Steps** — daily count
- **Calories** — intake or burn
- **Water** — volume consumed
- **Heart Rate** — BPM
- **Weight** — body mass

## Workout Types
Running, Cycling, Swimming, Strength, Yoga, HIIT, Walking, Other. Each workout captures: name, type, duration (minutes), calories burned, and optionally distance (km).

## Medicine Logs
`HealthMedicineLog` records link a `medicineId` to a `scheduledDate` (string, ISO date) and stamp `takenAt` (epoch ms) when a dose is marked taken. `unlogMedicine` removes the log entry for a given medicine + date combination to undo a dose mark.

## UI Structure
- **Health Tracker** — top-level page with three tabs: Overview, Logs, Workouts, plus a Medicines section
- **Health Overview** — summary dashboard with metric trends; supports Grid/List `viewMode`
- **Health Logs** — chronological list of `HealthEntry` records
- **Workouts Section** — list of `HealthWorkout` sessions
- **Health Entry Dialog** — presentational dialog for adding a health metric log; data persistence handled by the parent page via `onSave` prop
- **Workout Dialog** — presentational dialog for adding/editing a workout; same pattern
- **Medicine Dialog** — presentational dialog for creating/editing a `HealthMedicine` schedule

## Architecture Notes
- No Redux slice. Data is read via `useLiveQuery` (Dexie reactive queries) in query hooks.
- Mutation logic (create/update/delete) lives in the page/screen component and calls `healthRepo` directly — not inside query hooks and not inside dialogs.
- Dialogs are presentational; they receive an `onSave` callback and never import `healthRepo`.
- All user-facing mutations must surface a success toast and a destructive error toast (via `useToast`) — the page component owns this responsibility.
