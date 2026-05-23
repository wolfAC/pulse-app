# Architecture

## Routing

- Next.js App Router
- route groups for dashboards
- server-first architecture
- Intercepting and Parallel routes (`@modal/(.)`) used for dialogs to maintain state while providing a direct URL
- Full-page mirror routes for all modals to prevent 404s on direct access/search navigation

## State

- Redux Toolkit
- local component state for UI

## UI

- shadcn/ui
- TailwindCSS

## Testing

- cypress

## Data Fetching

- server actions preferred
- client fetching only for interactive flows

## Folder Structure

- app/ routes
- features/ business logic
- components/ reusable UI
