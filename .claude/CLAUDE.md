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
- @tanstack/react-query v5 (the only state layer; no Redux, Zustand, context stores or `useLiveQuery`)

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
- **AI Assistant**: On-device assistant for finance, health and performance questions (WebLLM on web, llama.cpp in Tauri), with add-transaction-by-chat and dashboard summaries. See `.claude/contexts/feature/ai.md`.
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
- read slices of query data with `select` (e.g., `usePrefs({ select: (p) => p.currency })`). Never copy query data into `useState` or context
- use exact TypeScript types and avoid `any`
- use epoch milliseconds (`number`) for all system timestamps (`createdAt`, `updatedAt`, `deletedAt`) instead of ISO strings
- get the signed-in email with `useCurrentEmail()` (a `select` over the `keys.auth.user` query). Device prefs come from `usePrefs()` / `useUpdatePrefs()`, theme from `next-themes`, shareable UI state from URL params, and transient UI state from local `useState`
- use `useToast`/`toast` from `@/hooks/use-toast` for ALL user feedback. Do NOT use `sonner` (removed) or any other toast library. Call `toast({ title, description })` for success and `toast({ variant: "destructive", title, description })` for failure.
- write Tailwind classes in their canonical form (the editor's `suggestCanonicalClasses` hint): `wrap-break-word` not `break-words`, `*:data-[slot=x]:` not `[&>[data-slot=x]]:`, `has-data-[state=checked]:` not `has-[[data-state=checked]]:`, `bg-background!` not `!bg-background`. Run `pnpm tw:check` (or `pnpm tw:fix` to rewrite them) before finishing; `pnpm check` includes it
- animate everywhere and never gate animation on reduced motion: no `prefers-reduced-motion` media queries, no `motion-reduce:` / `motion-safe:` Tailwind variants, no `useReducedMotion` or `matchMedia` checks that skip or shorten an animation. The user wants motion always on, whatever the OS setting
- every user action that persists or mutates data (create/update/delete/import/sync) MUST surface a success toast on completion and a destructive error toast on failure. The page/screen `onSave`/handler owns this feedback, not the dialog.

## Architecture

- feature folder structure: `src/features/[feature-name]/{components,types,constants,hooks,workers}`
- API routes: `app/api/[route]/route.ts` for server-side logic and integration
- repository pattern: all DB access MUST be through `src/repositories/[feature]Repo.ts`
- hook separation: `src/features/<f>/hooks/queries.ts` holds read-only `useQuery` hooks over the repo (Dexie queries use `localQueryOptions` from `@/lib/query/client`). `hooks/mutations.ts` holds `useMutation` hooks that call the repo and `invalidateQueries` the feature's `all` key on success, with no toasts. Query keys come only from `src/lib/query/keys.ts`. Use the query's or mutation's `isPending` for loading; there is no global loading flag. Any write outside a mutation (sync, import, workers) must invalidate the affected keys.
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
