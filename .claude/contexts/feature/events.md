# Events Feature

## Overview
The Events feature provides a chronological activity tracker and timeline for the user's life. It allows users to record significant events, milestones, and activities, categorizing them by impact and type to visualize their progress and history.

## Core Components
- **Event Timeline**: A visual representation of events ordered by date, allowing users to scroll through their history.
- **Event Tracker**: The main management interface for viewing and filtering events.
- **Event Dialog**: A presentational modal used for both creating and editing events.
- **Event Filters**: A system to narrow down events by category (e.g., career, health, personal) and impact level.

## Event Data Model
Events are stored with the following key attributes:
- **Categories**: `personal`, `career`, `finance`, `health`, `productivity`.
- **Impact Level**: A numeric scale (1-5) representing the significance of the event.
- **Timeframe**: `startDate` (required) and optional `endDate` to handle durations.
- **Tags**: A flexible array of strings for custom categorization and search.

## User Flow & Operations
- **Creating Events**: Users add new events via the `/events/event/add` route or a modal, specifying the title, date, category, and impact.
- **Editing Events**: Existing events can be modified via `/events/event/edit/[id]`.
- **Timeline Navigation**: The timeline provides a high-level view, while individual cards offer deeper details and quick access to edit.

## Technical Implementation
- **State Management**: Managed via Dexie.js through the `eventsRepo`.
- **Data Fetching**: The `useEvents` hook wraps `useLiveQuery` to provide real-time updates to the timeline and tracker.
- **Performance**: The timeline utilizes optimized rendering to handle large numbers of event entries.
