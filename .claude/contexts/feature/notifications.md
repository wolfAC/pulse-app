# Notifications Feature

## Overview
The Notifications feature is a system-wide alert and communication center. It informs users about upcoming reminders, performance insights, system warnings, and achievements. It integrates with other features (Goals, Events, Finance) to provide a unified stream of alerts.

## Core Components
- **Notification List**: The main view for all notifications, ordered by recency.
- **Notification Card**: An individual alert item showing the message, category, and priority.
- **Notification Filters**: Allows users to filter alerts by type or category.
- **Unread Indicator**: A global badge showing the count of unread notifications.

## Notification Data Model
Notifications are categorized to ensure the user can distinguish between different types of alerts:
- **Types**: `reminder`, `insight`, `warning`, `achievement`, `system`.
- **Categories**: `goals`, `finance`, `health`, `productivity`, `events`, `general`.
- **Priority**: `low`, `medium`, `high`.
- **Read Status**: A boolean `read` flag to track acknowledgment.
- **Source Link**: `sourceId` and `actionUrl` to allow users to navigate directly to the entity that triggered the notification.

## Notification Generation
Notifications can be triggered from several sources:
- **User Actions**: Direct alerts triggered by system events.
- **Reminder Engine**: A background process (utilizing `reminder.worker.ts`) that scans Goals and Events for upcoming deadlines and automatically generates "reminder" type notifications.
- **System Alerts**: Warnings about data sync or account status.

## User Flow & Operations
- **Viewing Alerts**: Users access the notifications center to see a chronological list of messages.
- **Managing Status**: Users can mark individual notifications as read or use the "Mark all as read" functionality.
- **Direct Action**: Clicking a notification can take the user to the relevant feature area via the `actionUrl`.

## Technical Implementation
- **State Management**: Managed via Dexie.js through the `notificationsRepo`.
- **Real-time Updates**: Uses `useNotifications` hook with `useLiveQuery` for instant UI updates when new notifications arrive.
- **Background Processing**: The `ReminderWorkerManager` orchestrates the periodic check for reminders without blocking the main UI thread.
