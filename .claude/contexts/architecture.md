# Architecture

## Routing

- Next.js App Router
- Route groups for dashboards
- Server-first architecture
- Intercepting and Parallel routes (`@modal/(.)`) used for dialogs to maintain state while providing a direct URL
- Full-page mirror routes for all modals to prevent 404s on direct access/search navigation
- API Routes: `app/api/[route]/route.ts` used for server-side logic and external integrations (refer to `backend.md` for details).

## State

- Dexie.js (IndexedDB) for persistent application data (Transactions, Budgets, Goals, Performance Reviews)
- Redux Toolkit for ephemeral UI state and global settings
- **Redux-Persist**: All persistent UI state and user preferences are stored via `redux-persist` to ensure consistency across page refreshes.
- Local component state for UI

## UI

- shadcn/ui
- TailwindCSS

## Testing

- cypress

## Data Fetching

- Server actions preferred
- Client fetching only for interactive flows

## Folder Structure

- `app/` routes
- `src/features/[feature-name]/{components,types,constants,hooks,workers}` business logic
- `src/components/` reusable UI
- `src/repositories/` database access layer

## Drive Sync System

The application implements a multi-device synchronization system via Google Drive:
- **Client-Side**: `SyncProvider` orchestrates the process, using dedicated Web Workers (`backup.worker.ts`, `import.worker.ts`, `sync.worker.ts`) to handle heavy data processing without blocking the UI.
- **Server-Side**: A set of API routes in `app/api/drive/` handles OAuth2 token exchange and secure communication with the Google Drive API.
- **Storage**: Data is stored in the Google Drive `appDataFolder`, ensuring user privacy and isolation from other Drive files.
- **Conflict Resolution**: Implements a business-key based deduplication strategy to handle data merges across devices.
