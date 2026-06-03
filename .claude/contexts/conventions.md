# Conventions

## Package Management

- **Always use `pnpm`** for installing dependencies and running scripts. Avoid `npm` or `yarn` to maintain lockfile consistency.

## State Persistence

- **Forbidden**: Direct use of `localStorage` or `sessionStorage`.
- **Requirement**: All persistent UI state, user preferences, and session metadata must be stored in Redux and persisted via `redux-persist`.
- This ensures a single source of truth and consistent state hydration across page refreshes.

## Components

- One responsibility per component
- Avoid giant files
- Extract hooks when logic grows
- **Dumb Dialog Pattern**: Dialogs and Modals must be presentational components. They must not call repositories or services directly; all persistence logic is handled in the parent page/screen and passed via an `onSave` prop.
- **Modal Navigation**: Use `router.back()` instead of `router.replace()` when closing a modal to maintain consistent browser history.

## Client Components

- **Providers**: All provider components (e.g., `StoreProvider`, `AuthProvider`) MUST start with the `"use client";` directive. This prevents `TypeError: Super expression must either be null or a function` errors during Next.js static generation, especially when using libraries like `redux-persist`.

## Styling

- Tailwind only
- Avoid inline styles

## Imports

- Use alias imports (`@/...`)
- Group imports by type

## Naming

- PascalCase components
- camelCase functions
- kebab-case route folders

## Date and Time

- Always use timestamp in ms only

## Forms

- Controlled inputs
- Shared validation utilities
- Use `react-hook-form` for all complex input states and form management.
- **Validation**: Always use **Zod** for schema definition and runtime validation. Use `@hookform/resolvers/zod` to link Zod schemas to forms.
