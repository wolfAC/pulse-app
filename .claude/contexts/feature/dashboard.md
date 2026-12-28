# Dashboard Feature

## Overview

The Dashboard is the central hub of the Zenso application, providing users with a high-level overview of their personal finance, health metrics, goal progress, learning activity, and performance. It is designed to be a "single pane of glass" for life tracking.

## Core Components

All components live in `src/features/dashboard/components/`.

| Component | File | Description |
|-----------|------|-------------|
| `Dashboard` | `dashboard.tsx` | Root layout component; composes all snapshot cards and charts |
| `ProductivityScoreCard` | `productivity-score-card.tsx` | Radial-style score card from performance analytics; shows latest score, trend, and strongest metric |
| `GoalsProgress` | `goals-progress.tsx` | List of active goals with progress bars, status badges, and due dates |
| `LearningSnapshot` | `LearningSnapshot.tsx` | Grid of learning metrics (courses in-progress, completed, books YTD, hours); empty state if no data |
| `HealthSummary` | `health-summary.tsx` | Progress bars for sleep, steps, calories, and water averages against daily targets |
| `FinanceScoreCard` | `finance-score-card.tsx` | Finance health score out of 100 with savings-rate trend badge |
| `WeeklyActivityChart` | `weekly-activity-chart.tsx` | Area chart of the last 7 workouts (calories burned + duration); loaded via `next/dynamic` |
| `SpendingTrendChart` | `spending-trend-chart.tsx` | 6-month income vs. expenses area chart; loaded via `next/dynamic` |
| `HabitStreakSummary` | `habit-streak-summary.tsx` | Today's habit completion count and percentage; returns `null` when no active habits |
| `TopNavbar` | `top-navbar.tsx` | Top navigation bar with search trigger |
| `AppSidebar` | `app-sidebar.tsx` | Side navigation component |

### LearningSnapshot

`LearningSnapshot` reads from the analytics cache via `useLearningStats(currentEmail)`, which queries `analyticsCache` for key `lea_<email>`. It does not take `currentEmail` as a prop — it calls `useCurrentEmail()` internally.

Displayed metrics (from `LearningAnalytics`):
- **In Progress** — `stats.courses.activeCount`
- **Completed** — `stats.courses.completedCount`
- **Books YTD** — `stats.books.yearToDateCount`
- **Hours** — `stats.totalHoursCalculated`

Returns an `EmptyState` card when all four source counts are zero or when `stats` is `undefined`.

## Analytics Cache Read Pattern

All dashboard stat components read from the `analyticsCache` Dexie table via `useLiveQuery`. They do NOT query raw feature tables (transactions, health entries, etc.) directly. The cache is keyed by a deterministic `<prefix>_<email>` string.

| Module | Cache key | Hook | Type |
|--------|-----------|------|------|
| Finance | `fin_<email>` | `useFinanceStats` | `FinanceAnalytics` |
| Health | `hel_<email>` | `useHealthStats` | `HealthAnalytics` |
| Habits | `hab_<email>` | _(no dashboard card; used in analytics pipeline)_ | `HabitsAnalytics` |
| Goals | `gol_<email>` | _(goals read directly via `useGoals`)_ | `GoalsAnalytics` |
| Performance | `per_<email>` | `usePerformanceStats` | `PerformanceAnalytics` |
| Learning | `lea_<email>` | `useLearningStats` | `LearningAnalytics` |

> Note: `useHealthStats` uses prefix `hel_` (not `hlt_`). `usePerformanceStats` uses `per_` (not `perf_`). These are the actual keys written by the analytics worker manager.

### Stale-cache refresh

Each stats hook (`useFinanceStats`, `useHealthStats`, `usePerformanceStats`) also runs a `useEffect` on mount that calls `analyticsWorkerManager.refreshStats(userEmail)` if the cache entry is absent or older than 15 minutes. `useLearningStats` is a leaner hook — it only reads from the cache and relies on the manager being triggered elsewhere.

## Analytics Worker Pipeline

The analytics pipeline is managed by `src/lib/analytics/analytics-worker-manager.ts` (`AnalyticsWorkerManager` singleton exported as `analyticsWorkerManager`).

**Flow:**
1. **Manager** fetches all raw data from Dexie for a given `userEmail` (transactions, budgets, categories, health entries, workouts, habits, check-ins, goals, reviews, learning items).
2. **Manager** posts a `COMPUTE_ALL` message to `analytics.worker.ts` (a Web Worker).
3. **Worker** computes `AnalyticsResult` (all six module analytics objects) and returns a `RESULT` message.
4. **Manager** writes six `AnalyticsCache` entries to Dexie via `bulkPut` using the deterministic key scheme above.
5. **Manager** calls `generateInsights()` which reads the freshly written cache, sends a `GENERATE_INSIGHTS` message to the worker, and persists the resulting `AIInsight[]` to `aiInsightsCache`.

Concurrent refresh requests for the same `userEmail` are deduplicated via an in-flight map — only one `_doRefreshStats` promise runs at a time per user.

## Dashboard Layout

`Dashboard` uses `useCurrentEmail()` and `useMobileContext()`. The layout is a responsive CSS grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`) with specific span overrides:

- `ProductivityScoreCard` — 1 column
- `GoalsProgress` — 1 col on md, 2 cols on lg
- `LearningSnapshot` — 1 column
- `HealthSummary` — 1 column
- `WeeklyActivityChart` — full width (`col-span-full lg:col-span-2`)
- `FinanceScoreCard` — 1 column
- `SpendingTrendChart` — full width (`col-span-full lg:col-span-2`)

`WeeklyActivityChart` and `SpendingTrendChart` are loaded with `next/dynamic` (SSR disabled) to avoid hydration issues with Recharts. Both show a `<Skeleton>` while loading.

Below the grid, `InsightsDashboardSection` is rendered inside a `SectionErrorBoundary`.

## Key Characteristics

- **Local-First with Cloud Sync**: Data is stored in Dexie (IndexedDB) for privacy and offline availability, with optional synchronization and backup via Google Drive.
- **Responsive Design**: Optimized for both desktop and mobile views. Mobile gets extra bottom padding (`pb-24`) to clear the bottom navigation bar.
- **Analytics-Driven Snapshots**: Stat cards read pre-computed analytics from the cache, keeping the dashboard fast and decoupled from raw table queries.
- **Modular Architecture**: Each module (finance, health, goals, learning, performance) contributes exactly one snapshot card composed in `dashboard.tsx`.

## User Flow

1. **Onboarding**: Users answer one question per screen (name, email, PIN, income, savings, goals; see `../ui/cut-screens.md`).
2. **Dashboard**: After onboarding, users land on the dashboard where they can view their aggregated data.
3. **Deep Dives**: From the dashboard, users can open modals or navigate to specific pages to add or edit entries (e.g., adding a budget or updating a goal).

## Types

Prop interfaces are defined in `src/features/dashboard/types/index.ts`. Most stat cards accept `{ currentEmail: string }`. `LearningSnapshot` and `HabitStreakSummary` take no props (they call `useCurrentEmail()` internally).
