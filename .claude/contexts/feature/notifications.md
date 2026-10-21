# Notifications Feature

## Overview
The Notifications feature is a system-wide alert and communication center. It informs users about upcoming reminders, performance insights, system warnings, and achievements. It integrates with other features (Goals, Events, Finance, Health, Habits, Learning, Performance) to provide a unified stream of alerts.

## Core Components
- **Notification List**: The main view for all notifications, ordered by recency.
- **Notification Card**: An individual alert item showing the message, category, and priority.
- **Notification Filters**: Allows users to filter alerts by type or category.
- **Unread Indicator**: A global badge showing the count of unread notifications.

## Notification Data Model
`Notification` extends `SyncableEntity` (from `src/db/base/syncable.ts`), which adds: `id`, `createdAt`, `updatedAt`, `deleted`, `deletedAt?`, `sourceDevice`, `syncVersion`.

Full interface (`src/db/types.ts`):
```ts
interface Notification extends SyncableEntity {
  userEmail: string;
  title: string;
  normalizedTitle?: string;   // lowercase-trimmed title, written on create for dedup
  message: string;
  type: "reminder" | "insight" | "warning" | "achievement" | "system";
  category: "goals" | "finance" | "health" | "productivity" | "events" | "general" | "performance" | "habits" | "learning";
  read: boolean;
  priority: "low" | "medium" | "high";
  scheduledFor?: string;
  sourceId?: string;
  actionUrl?: string;
}
```

**Categories** (full set): `goals`, `finance`, `health`, `productivity`, `events`, `general`, `performance`, `habits`, `learning`.

## Repository: `notificationsRepo` (`src/repositories/notificationsRepo.ts`)

| Method | Behaviour |
|---|---|
| `getNotifications(userEmail?)` | Returns non-deleted records filtered by `!n.deleted`, reverse-sorted by insertion order. |
| `getUnreadCount(userEmail)` | Counts records where `!n.deleted && !n.read`. |
| `createNotification(data)` | **Dedup check first** (see below), then adds with `normalizedTitle`, timestamps, `deleted: false`, `sourceDevice: "web"`, `syncVersion: 1`. Returns existing `id` if duplicate. |
| `markAsRead(id)` | Sets `read: true` on a single record. |
| `markAllAsRead(userEmail)` | Sets `read: true` on all unread records for the user. |
| `deleteNotification(id)` | **Hard deletes** the record from IndexedDB (not a soft delete). |

### 24-hour Dedup Logic
`createNotification` prevents duplicate notifications within a 24-hour sliding window:
1. Computes `normalizedTitle = title.toLowerCase().trim()`.
2. Queries notifications for the same `userEmail` created within the last 24 hours.
3. Match condition (in priority order):
   - If `sourceId` is provided: matches on `n.sourceId === sourceId`.
   - Otherwise: matches on `n.normalizedTitle === normalizedTitle && n.category === category`.
4. If a match exists, returns its `id` without creating a new record.

## Reminder Engine Architecture

### Worker Boundary (pure computation)
`reminder.worker.ts` (`src/lib/notifications/reminder.worker.ts`) is **pure computation only** — it has no DB or repository imports. It receives data via `postMessage` and returns computed results.

- **Input message**: `{ type: "CHECK_REMINDERS", payload: { userEmail, items: ReminderInput[] } }`
- **`ReminderInput`**: `{ id, title, dueDate?, startDate?, status?, kind: "goal" | "event" }`
- **Output message**: `{ type: "REMINDERS_READY", payload: { notifications: NotificationInput[] } }`
- **Error output**: `{ type: "CHECK_ERROR", payload: { error: string } }`
- Logic: generates a reminder notification for goals with `status === "active"` due within the next 24 hours, and for events starting within the next 24 hours.

### Manager (`ReminderWorkerManager`, `src/lib/notifications/reminder-worker-manager.ts`)
The manager runs on the **main thread** and owns all DB access:

1. **`init()`**: Spawns the worker and registers the `onmessage` handler. On `REMINDERS_READY`, iterates the returned notification list, calls `notificationsRepo.createNotification()` for each (dedup is handled there), and dispatches a browser notification via `BrowserNotifications.send()`.
2. **`checkReminders(userEmail)`**: Fetches goals and events from Dexie using `goalsRepo` and `eventsRepo` on the main thread, maps them to `ReminderInput[]`, and posts `CHECK_REMINDERS` to the worker.
3. **`terminate()`**: Terminates the worker and clears the reference.

A singleton `reminderWorkerManager` is exported for app-wide use.

## Notification Generation Sources
- **Reminder Engine**: `ReminderWorkerManager` periodically checks Goals and Events for upcoming deadlines and generates `reminder`-type notifications.
- **User Actions / System**: Direct alerts triggered by system events or other feature logic (via `notificationsRepo.createNotification()` directly).
- **System Alerts**: Warnings about data sync or account status.

## User Flow & Operations
- **Viewing Alerts**: Users access the notifications center to see a chronological list of messages (non-deleted, most-recent first).
- **Managing Status**: Users can mark individual notifications as read or use "Mark all as read".
- **Direct Action**: Clicking a notification navigates to the relevant feature area via `actionUrl`.

## Technical Implementation
- **Storage**: Dexie.js (IndexedDB) via `notificationsRepo`. All `Notification` records extend `SyncableEntity` to support Drive sync.
- **Real-time Updates**: `useNotifications` hook (`src/features/notifications/hooks/useNotifications.ts`) uses `useLiveQuery` for reactive UI updates when notifications are added or changed.
- **Background Processing**: `ReminderWorkerManager` orchestrates the periodic reminder check off the main UI thread. The worker is pure JS computation; all I/O happens in the manager.
