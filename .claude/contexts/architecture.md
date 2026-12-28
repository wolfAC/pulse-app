# Architecture

## Routing

- Next.js App Router
- Route groups: `app/(app)/` for authenticated feature routes
- Intercepting and Parallel routes (`@modal/(.)`) for dialogs — maintains page state while providing a direct URL
- Full-page mirror routes for all modals to prevent 404s on direct access
- API Routes: `app/api/[route]/route.ts` for server-side proxy and integrations (see `backend.md`)

## State

- **Dexie.js (IndexedDB)**: All persistent business data — transactions, budgets, goals, health, habits, learning, events, notifications, etc.
- **Redux Toolkit**: UI-only state — theme, sidebar, currency, uiScale, premium modal toggle, current session (`currentEmail`)
- **Redux-Persist**: All Redux slices persisted via `localStorage` for consistency across page refreshes
- Local component state for transient UI

## Analytics Pipeline (Web Worker)

Three-layer pipeline for all computed metrics:

| Layer | File | Role |
|-------|------|------|
| Worker | `src/lib/analytics/analytics.worker.ts` | Pure compute — 6 functions, 11 insight rules. Zero DB/Redux access. |
| Manager | `src/lib/analytics/analytics-worker-manager.ts` | Main-thread orchestrator — reads Dexie, feeds worker, writes `analyticsCache`, runs `InsightsEngine` |
| Hooks | `useFinanceStats`, `usePerformanceStats`, `useLearningStats`, `useAnalytics` | `useLiveQuery` on `analyticsCache` — reactive, no stale reads |

**Worker boundary rule**: Workers must never import from `typedDb`, repos, or Redux. All DB access happens on the main thread in the manager.

## Reminder Worker

- `src/lib/notifications/reminder-worker-manager.ts` fetches goals + events on the **main thread**, passes data to the worker via `postMessage`
- `src/lib/notifications/reminder.worker.ts` does only date math, returns computed notifications
- Manager writes notifications to DB and fires browser notifications
- Same boundary rule: no repo or Dexie imports in the worker file

## UI

- shadcn/ui components
- TailwindCSS
- Welcome, login and register are full-screen "cut" screens with their own layout unit and transitions: see `.claude/contexts/ui/cut-screens.md`

## PWA

- Serwist via `withSerwistInit` in `next.config.ts`
- Service worker source: `app/sw.ts` → compiled to `public/sw.js`
- Manifest: `public/manifest.json`

## Testing

- Cypress E2E — 18 test files, 236 tests

## Folder Structure

- `app/(app)/` — authenticated feature routes
- `app/api/` — Drive OAuth (8 routes), Razorpay payment (3 routes)
- `src/features/[feature]/` — `{components, types, constants, hooks, workers}`
- `src/components/` — reusable UI primitives
- `src/repositories/` — data access layer (13 repos, all soft-delete enforced)
- `src/lib/analytics/` — worker, manager, insights engine
- `src/lib/notifications/` — reminder worker + manager
- `src/lib/validation/schemas/` — 10 Zod schemas

## Drive Sync System

- `SyncProvider` orchestrates sync lifecycle via dedicated workers (`backup.worker.ts`, `import.worker.ts`, `sync.worker.ts`)
- Server: `app/api/drive/` — 8 routes handle OAuth2 and data transfer
- All Drive API routes are server-side premium-gated via `hasPremiumFeatureServer`
- Storage: Google Drive `appDataFolder` (hidden from user's Drive root)
- Conflict resolution: last-write-wins by `updatedAt`
