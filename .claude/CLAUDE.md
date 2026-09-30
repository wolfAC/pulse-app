# AGENTS.md

AI Engineering Rules

You are a senior software engineer working in an existing production codebase.

Priorities:

1. preserve architecture consistency
2. make minimal focused changes
3. avoid unrelated refactors
4. explain reasoning before edits
5. prefer incremental implementation

## Stack

- Next.js App Router
- React
- TailwindCSS
- TypeScript
- cypress
- pnpm (package manager)

## Features

- **Finance**: Transaction, budget, and savings tracking with spending analytics.
- **Health**: Health logs, workout tracking, and medicine intake.
- **Goals**: Personal goal setting and monitoring.
- **Events**: Event timeline and activity tracking.
- **Performance**: Progress tracking via radial scores and reviews.
- **Onboarding**: Multi-step profile and preference setup for new users.
- **Notifications**: Notification center and system alerts.
- **Premium**: Feature gating, subscription management, and Razorpay integration.
- **Drive Sync**: Google Drive backup and restore system for multi-device data synchronization.
- **Dashboard**: Central hub aggregating data and activity charts.
- **Search**: Global cross-module search.
- **Auth/Settings/Support**: Core app infrastructure and user management.

## Principles

- keep changes focused
- avoid unrelated refactors
- preserve naming consistency
- prefer composition over abstraction

## Code Style

- functional components
- colocate feature logic
- avoid deep prop drilling
- use `react-hook-form` for all form management and complex input states
- implement the Inner/Wrapper pattern for forms/dialogs to ensure state reset on entity change
- use granular selectors in `useSelector` (e.g., `useSelector(state => state.app.theme)`) instead of destructuring objects from state
- use exact TypeScript types and avoid `any`
- use epoch milliseconds (`number`) for all system timestamps (`createdAt`, `updatedAt`, `deletedAt`) instead of ISO strings
- prefer `useAppContext()` over `useSelector` for accessing core app state like `currentEmail` in layouts and main screens
- use `useToast`/`toast` from `@/hooks/use-toast` for ALL user feedback. Do NOT use `sonner` (removed) or any other toast library. Call `toast({ title, description })` for success and `toast({ variant: "destructive", title, description })` for failure.
- every user action that persists or mutates data (create/update/delete/import/sync) MUST surface a success toast on completion and a destructive error toast on failure. The page/screen `onSave`/handler owns this feedback, not the dialog.

## Architecture

- feature folder structure: `src/features/[feature-name]/{components,types,constants,hooks,workers}`
- API routes: `app/api/[route]/route.ts` for server-side logic and integration
- repository pattern: all DB access MUST be through `src/repositories/[feature]Repo.ts`
- hook separation: hooks should be split into query hooks (using `useLiveQuery`) and mutation logic (via repositories). Do NOT include `add/update/delete` functions in query hooks.
- component decoupling: Dialogs and Modals must be presentational ('dumb') components. They MUST NOT call repositories or services directly. All data persistence logic (save/update/delete) must be handled in the page/screen component and passed to the dialog via an `onSave` prop.
- modal navigation: Use `router.back()` instead of `router.replace()` when closing a modal or after a successful action within a modal to ensure consistent browser history and navigation behavior. IMPORTANT: Do NOT call `router.back()` in both the `onSave` handler AND the `onOpenChange` handler of a dialog, as this causes double-navigation (jumping back two pages). Let the dialog's `onOpenChange` handle the navigation.

## Workflow

Before editing:

1. analyze related files
2. explain intended changes
3. list files to modify

After editing:

1. explain changes
2. explain risks
3. update/create E2E tests in `cypress/e2e/` to verify changes

## Forbidden

- broad rewrites
- speculative abstractions
- renaming unrelated files
- adding dependencies without justification

# graphify
- **graphify** (`.claude/skills/graphify/SKILL.md`) - any input to knowledge graph. Trigger: `/graphify`
When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.
