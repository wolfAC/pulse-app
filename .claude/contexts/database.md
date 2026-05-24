# Database Implementation (Dexie.js)

## Overview
The application uses **Dexie.js**, a minimalist wrapper for **IndexedDB**, to provide persistent, client-side storage. This allows the app to function offline, load data instantly, and handle larger datasets more efficiently than Redux state alone.

## Database Configuration
- **Instance**: The database is initialized in `/home/wolf/Documents/workspace/pulse-app/db/dexie.ts`.
- **Database Name**: `PulseFinanceDB`
- **Typing**: The `db` instance is cast to `PulseDatabase` as `typedDb` to provide full TypeScript type safety across the repository layer.
- **Versioning**: The schema is managed via `db.version(1).stores(dbSchema)`, ensuring consistent structure across user sessions.

## Data Access Pattern: The Repository Pattern
The app employs a **Repository Pattern** to decouple the database logic from the React components. Repositories provide a clean API for CRUD operations and encapsulate Dexie-specific queries.

**Example Repository**: `/home/wolf/Documents/workspace/pulse-app/repositories/transactionsRepo.ts`
- Encapsulates logic for `getById`, `getPaginated`, `create`, `update`, and `delete`.
- Handles complex queries (e.g., date filtering, pagination).

## State Synchronization
To keep the UI in sync with the database, the app uses `useLiveQuery` from `dexie-react-hooks`.
- **Reactive Updates**: Components automatically rerender when the underlying IndexedDB data changes.
- **Custom Hooks**: Specialized hooks (e.g., `useTransactions`, `useTransaction`) wrap `useLiveQuery` to provide a clean interface for components.

## Core Entities (Schema)
Entities are defined in `/home/wolf/Documents/workspace/pulse-app/lib/types/db.ts` and include:
- **User**: Profile information and authentication.
- **Transaction**: Financial movements (income/expense), linked to users and categories.
- **Budget**: Monthly spending limits per category.
- **SavingsGoal**: Targets and progress for financial goals.
- **Review**: Performance reflections and metrics.
- **Health Data**: Metrics, workouts, and medicine logs.
- **Infrastructure**: Sync queues, analytics caches, and audit logs.

## Key Performance Design Decisions
- **Indexing**: The schema utilizes IndexedDB indices for common query patterns (e.g., `userEmail`, `walletId`, `categoryId`) to ensure $O(\log n)$ lookup performance.
- **UUIDs**: All entities use UUID strings as primary keys to avoid collisions and simplify synchronization with potential backend services.
- **Transactions**: Critical multi-table updates are wrapped in `typedDb.transaction()` to ensure atomicity.
