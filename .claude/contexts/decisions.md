# Decisions

## Redux Toolkit chosen over Zustand
- Predictable structure, devtools, existing ecosystem fit
- **Scope**: Redux holds only UI state and session (`currentEmail`). All business data lives in Dexie. Do not put feature data in Redux slices.

## App Router only
- Server components, layout support, intercepting routes for modals

## shadcn/ui adopted
- Accessibility, composability, consistent design tokens

## react-hook-form for all forms
- Prevents full-dialog rerenders on every keystroke
- Simplifies Zod integration via `@hookform/resolvers/zod`
- **Inner/Wrapper pattern**: Use a wrapper component to unmount/remount the inner form when the entity changes, ensuring `defaultValues` are always fresh

## Epoch milliseconds for all timestamps
- All `createdAt`, `updatedAt`, `deletedAt` fields store epoch ms (`number`), never ISO strings
- Consistent cross-device sorting without timezone issues

## Soft-delete over hard-delete
- All user data is soft-deleted (`deleted: true`, `deletedAt`, `syncVersion++`)
- Enables Drive sync tombstones and conflict resolution
- Exception: cache tables (`analyticsCache`, `aiInsightsCache`) may be purged directly

## SyncableEntity as the base for Drive-syncable data
- All entities that participate in Drive backup extend `SyncableEntity`
- Ensures uniform `syncVersion`, `sourceDevice`, `deleted` fields across all synced tables
- `User`, `Wallet`, `Category` are intentionally excluded (config, not synced)

## Worker boundary: no DB access from workers
- `analytics.worker.ts` and `reminder.worker.ts` must never import `typedDb` or repositories
- Managers (main thread) fetch data, pass it via `postMessage`, receive results, write to DB
- Rationale: workers cannot reliably open IndexedDB connections; keeps DB access centralized and testable

## toast via useToast only
- All user feedback (success/error) uses `toast()` from `@/hooks/use-toast`
- `sonner` is removed — do not use it
- Every mutating action (create/update/delete/import/sync) must show a success toast on completion and a destructive error toast on failure

## Modal navigation: router.back() not router.replace()
- Closing a modal or completing a modal action uses `router.back()`
- Do NOT call `router.back()` in both `onSave` and `onOpenChange` — causes double-navigation (jumping back two pages)
- Let `onOpenChange` handle navigation; `onSave` should only persist data

## useAppContext for core session state
- Use `useAppContext()` to access `currentEmail`, theme, and other core app state in layouts and main screens
- Use `useSelector` with granular selectors (e.g. `useSelector(state => state.app.theme)`) — never destructure whole slices
