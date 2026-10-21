# Conventions

## Package Management
- **Always use `pnpm`**. Never `npm` or `yarn`.

## State Persistence
- **Forbidden**: Direct `localStorage` or `sessionStorage` access for app state
- All persistent UI state and user preferences go through Redux + `redux-persist`
- Business data goes through Dexie repositories — never into Redux

## Components
- One responsibility per component; avoid giant files; extract hooks when logic grows
- **Dumb Dialog / Dumb Modal**: Dialogs must be presentational — no direct repo or service calls. All persistence is handled in the parent page/screen and passed via `onSave` prop.
- **Inner/Wrapper pattern**: For forms/dialogs, use a wrapper that unmounts the inner form when the entity prop changes, ensuring `defaultValues` are always fresh on open.
- **Modal navigation**: Use `router.back()` when closing a modal. Do NOT call `router.back()` in both `onSave` AND `onOpenChange` — this causes double-navigation.

## Client Components
- All provider components (`StoreProvider`, `AuthProvider`, etc.) MUST start with `"use client"` to avoid Next.js static generation errors with `redux-persist`.

## Styling
- Tailwind only; avoid inline styles
- Mobile-first responsive — use `lg:` prefix for desktop-only card/padding variants

## Imports
- Use alias imports (`@/...`)
- Group imports by type (external libs → internal aliases → relative)

## Naming
- PascalCase components; camelCase functions; kebab-case route folders

## Date and Time
- **All system timestamps are epoch milliseconds (`number`)** — `createdAt`, `updatedAt`, `deletedAt`
- Never store ISO strings in system timestamp fields

## Forms
- Use `react-hook-form` for all form management and complex input states
- Use **Zod** for schema definition; connect via `@hookform/resolvers/zod`
- Controlled inputs with shared validation utilities

## User Feedback (Toasts)
- **Use `toast` from `@/hooks/use-toast` for ALL user feedback**
- Do NOT use `sonner` (removed) or any other toast library
- Success: `toast({ title, description })`
- Failure: `toast({ variant: "destructive", title, description })`
- Every mutating action (create/update/delete/import/sync) **must** show a success toast on completion and a destructive error toast on failure
- The page/screen `onSave` handler owns toast feedback — not the dialog

## State Access
- Use `useAppContext()` for core app state (`currentEmail`, theme) in layouts and main screens
- Use granular `useSelector` selectors: `useSelector(state => state.app.theme)` — never destructure whole objects from state

## Data Access
- All DB access through repositories in `src/repositories/`
- Never query `typedDb` directly from components or hooks
- Query hooks use `useLiveQuery`; mutation logic lives in repositories
- Soft-delete always: set `deleted: true`, never hard-delete user data

## Worker Boundary
- Workers (`analytics.worker.ts`, `reminder.worker.ts`) must never import `typedDb` or repositories
- Managers (main thread) handle all DB reads/writes and pass data via `postMessage`
