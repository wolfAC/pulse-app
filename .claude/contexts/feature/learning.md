# Learning Tracker Context

## Overview
The Learning Tracker lets users log and monitor all forms of self-directed learning — courses, books, certifications, videos, workshops, skill practice, drills, projects, research, problem-solving, architecture design, and custom types. Each item is tracked with a status, optional progress metrics, and rich metadata (platform, author, provider, etc.). The main screen provides a type-filtered, searchable grid/list view with a per-item segmented progress bar.

## Data Model

### `LearningItem` type (`src/features/learning/types/index.ts`)
Extends `SyncableEntity` (`src/db/base/syncable.ts`), which contributes: `createdAt`, `updatedAt`, `deleted`, `deletedAt?`, `sourceDevice`, `syncVersion`.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Primary key |
| `type` | `LearningItemType` | Discriminator — see Learning Types below |
| `title` | `string` | Required |
| `status` | `string` | Per-type literal set — see Status Literals below |
| `learningKey` | `string` | Dedup composite key — see Duplicate Prevention |
| `customTypeName?` | `string` | Only for `type === "custom"` |
| `platform?` | `string` | course, video, skill-practice, drill, problem-solving |
| `organiser?` | `string` | workshop |
| `provider?` | `string` | certification |
| `source?` | `string` | research, custom |
| `authors?` | `string` | research |
| `domain?` | `string` | project, architecture-design |
| `location?` | `string` | workshop |
| `category?` | `string` | book (genre), problem-solving (algorithm topic) |
| `difficulty?` | `string` | problem-solving: `"easy"` \| `"medium"` \| `"hard"` |
| `currentLevel?` | `string` | skill-practice |
| `practiceFrequency?` | `string` | skill-practice |
| `usedAt?` | `string` | open field |
| `author?` | `string` | book (single author string) |
| `url?` | `string` | course, video, project, research, problem-solving, custom |
| `resourceUrl?` | `string` | architecture-design |
| `examDate?` | `number` | certification (epoch ms) |
| `eventDate?` | `number` | workshop (epoch ms) |
| `publishedDate?` | `number` | research (epoch ms) |
| `startDate?` | `number` | course, book, project (epoch ms) |
| `completedDate?` | `number` | course, book, project (epoch ms) |
| `totalHours?` | `number` | course |
| `completedHours?` | `number` | course — used for progress bar |
| `totalPages?` | `number` | book |
| `currentPage?` | `number` | book — used for progress bar |
| `studyHours?` | `number` | certification |
| `durationMins?` | `number` | video |
| `watchedMins?` | `number` | video |
| `totalSessions?` | `number` | skill-practice |
| `totalReps?` | `number` | drill |
| `completedReps?` | `number` | drill — used for progress bar |
| `timeSpentMins?` | `number` | problem-solving |
| `score?` | `number` | certification |
| `targetScore?` | `number` | certification |
| `rating?` | `number` | course, book, video, workshop, research (1–5) |
| `notes?` | `string` | free-text |
| `tags` | `string[]` | multi-value; indexed in Dexie as `*tags` |

`NewLearningItem` omits the `SyncableEntity` fields (`id`, `createdAt`, `updatedAt`, `deleted`, `deletedAt`, `sourceDevice`, `syncVersion`) and makes `tags` optional.

### Dexie Table: `learningItems`
Schema string: `"id, type, status, learningKey, deleted, *tags, userEmail"`

Indexed fields: `id` (PK), `type`, `status`, `learningKey`, `deleted`, `*tags` (multi-entry), `userEmail`.

Added in **schema v4**; `userEmail` index added in **schema v7**.

## Repository: `learningRepo` (`src/repositories/learningRepo.ts`)

| Method | Signature | Description |
|---|---|---|
| `add` | `(item: NewLearningItem) => Promise<string>` | Builds `learningKey`, checks for duplicates (throws on match), inserts record, returns new `id` |
| `update` | `(id: string, changes: Partial<LearningItem>) => Promise<void>` | Merges changes with current `updatedAt = Date.now()` |
| `softDelete` | `(id: string) => Promise<void>` | Sets `deleted: true`, `deletedAt`, `updatedAt` — never hard-deletes |
| `getAll` | `() => Promise<LearningItem[]>` | Returns all items where `deleted === false` |
| `getById` | `(id: string) => Promise<LearningItem \| undefined>` | Raw get — does NOT filter deleted |
| `getByType` | `(type: LearningItemType) => Promise<LearningItem[]>` | Index scan on `type`, filters `!deleted` |
| `getByStatus` | `(status: string) => Promise<LearningItem[]>` | Index scan on `status`, filters `!deleted` |
| `isDuplicate` | `(learningKey: string) => Promise<boolean>` | Returns `true` if an active item with that key exists |
| `getStats` | `() => Promise<LearningStats>` | In-memory aggregation over all non-deleted items — see `LearningStats` shape |

### Soft-Delete Enforcement
All reads in `learningRepo` filter `!i.deleted`. `softDelete` sets `deleted: true` and stamps `deletedAt`. There is no hard-delete path.

## Duplicate Prevention: `learningKey`
`buildLearningKey` (private helper in `learningRepo`) composes a key as `"type::title::qualifier"` where the qualifier is type-specific:

| Type | Qualifier field |
|---|---|
| `book` | `author` |
| `course` | `platform` |
| `certification` | `provider` |
| `video` | `platform` |
| `workshop` | `organiser` |
| `skill-practice` | `title` (repeated) |
| `custom` | `customTypeName` |
| all others | `""` (empty) |

All parts are lowercased and trimmed. `learningRepo.add` throws `"A similar learning item already exists"` if an active item with the same key is found.

## Analytics: `computeLearning`
Located in `src/lib/analytics/analytics.worker.ts`. Cache key: `lea_${userEmail}` in the `analyticsCache` Dexie table.

### Input
All non-deleted `LearningItem` records passed in from the analytics worker payload.

### Output (`LearningAnalytics` from `src/lib/analytics/types.ts`)

| Field | Description |
|---|---|
| `courses.activeCount` | Items of type `course` or `certification` with status `in-progress` or `studying` |
| `courses.completedCount` | Items of type `course` or `certification` with status `completed` or `passed` |
| `courses.completionRate` | `completedCount / total course+cert items * 100` (integer %) |
| `leetcode.totalSolved` | `problem-solving` items with `status === "solved"` — sum of easy + medium + hard |
| `leetcode.easy` | Solved problems with `difficulty === "easy"` |
| `leetcode.medium` | Solved problems with `difficulty === "medium"` |
| `leetcode.hard` | Solved problems with `difficulty === "hard"` |
| `books.readingNow` | Book items with `status === "in-progress"` |
| `books.yearToDateCount` | Books `status === "completed"` with `completedDate` in the current calendar year |
| `books.topCategory` | Most frequent `category` value among all book items |
| `totalHoursCalculated` | Sum across all items: `completedHours` + `studyHours` + `timeSpentMins/60` + `watchedMins/60` (rounded to 1 dp) |
| `insights` | Up to 3 auto-generated advisory strings (e.g., too many active courses, encourage harder problems) |

### `useLearningStats` hook
`src/features/learning/hooks/useLearningStats.ts` — reads `analyticsCache.get("lea_${userEmail}")` via `useLiveQuery`. Returns `LearningAnalytics | undefined`.

## Learning Types (`LearningItemType`)
`"course" | "book" | "certification" | "video" | "workshop" | "skill-practice" | "drill" | "project" | "research" | "problem-solving" | "architecture-design" | "custom"`

## Status Literals (per type)
Defined in `LEARNING_STATUS_OPTIONS` (`src/features/learning/constants/index.ts`):

| Type | Statuses |
|---|---|
| `course` | `not-started`, `in-progress`, `completed`, `paused` |
| `book` | `not-started`, `in-progress`, `completed`, `abandoned` |
| `certification` | `planning`, `studying`, `passed`, `failed` |
| `video` | `to-watch`, `watching`, `watched` |
| `workshop` | `planned`, `attended`, `missed` |
| `skill-practice` | `active`, `paused`, `completed`, `dropped` |
| `drill` | `active`, `paused`, `mastered` |
| `project` | `planning`, `in-progress`, `completed`, `paused`, `abandoned` |
| `research` | `to-read`, `reading`, `read`, `summarised` |
| `problem-solving` | `todo`, `attempted`, `solved`, `needs-review` |
| `architecture-design` | `todo`, `in-progress`, `mastered` |
| `custom` | `todo`, `in-progress`, `done` |

**Completion statuses** (used by `getStats` and `LearningCard.isCompleted`): `completed`, `passed`, `watched`, `read`, `mastered`, `solved`, `done`.

**In-progress statuses**: `in-progress`, `studying`, `watching`, `reading`, `active`.

## UI Components

| Component | File | Responsibility |
|---|---|---|
| `LearningTracker` | `components/learning-tracker.tsx` | Main screen; owns the type-filter tabs (`NavTabs`), view-mode toggle (grid/list), FAB on mobile, and delete handler. Calls `learningRepo.softDelete` directly and emits toast feedback. Navigation to add/edit is via `router.push`. |
| `LearningDialog` | `components/learning-dialog.tsx` | Presentational create/edit form. Uses the Inner/Wrapper pattern — `LearningDialogInner` is keyed on `item?.id ?? "new"` via the `LearningDialog` wrapper. Uses `react-hook-form` + `zodResolver(learningItemSchema)`. Two tabs: **Details** (type selector + type-specific fields + tags) and **Progress & Notes** (status + notes). Does NOT call repo directly — receives `onSave: (data: LearningItemInput) => Promise<void>` prop. |
| `LearningCard` | `components/learning-card.tsx` | Displays a single item in grid or list view. Shows: type icon (color-coded), type name + platform, title, 10-segment progress bar, status badge, date, author, edit/delete actions. Progress is computed from `completedHours/totalHours` (course), `currentPage/totalPages` (book), or `completedReps/totalReps` (drill); falls back to 100% if `isCompleted`. Completed items render with `opacity-70` and strikethrough title. |
| `LearningStatusBadge` | `components/learning-status-badge.tsx` | Renders a colored `Badge` for any status literal. Unknown statuses fall back to secondary styling. |
| `LearningStats` | `components/learning-stats.tsx` | Three-card summary panel: Total, Completed, Active counts from a `LearningStats` object. |
| `LearningTypeTabs` | `components/learning-type-tabs.tsx` | Horizontal scrolling pill tab bar filtered by type; shows per-type count badges. Not currently used by `LearningTracker` (which uses `NavTabs` directly), but available as a standalone component. |
| `LearningTrackerSkeleton` | `components/learning-tracker-skeleton.tsx` | Shown while `useLearningItems()` returns `undefined`. |
| `LearningEmptyState` | `components/learning-empty-state.tsx` | Empty state shown when a filtered type tab has no items. |

## Hooks

| Hook | File | Description |
|---|---|---|
| `useLearningItems` | `hooks/useLearningItems.ts` | `useLiveQuery(() => learningRepo.getAll())` — reactive list of all non-deleted items |
| `useLearningSearch` | `hooks/useLearningSearch.ts` | Client-side fuzzy search via `fast-fuzzy` over `title`, `tags`, `platform`, `author`, `source`. Threshold: 0.3. |
| `useLearningStats` | `hooks/useLearningStats.ts` | Reads `lea_${userEmail}` from `analyticsCache` via `useLiveQuery`. |

## Routing (App Router)

| Route | File | Notes |
|---|---|---|
| `/learning` | `app/(app)/learning/page.tsx` | Renders `LearningTracker`; calls `useOpenFromSearch(MODULE_MODAL_PATH.learningItem)` to support deep-link from global search |
| `/learning/add` | `app/(app)/learning/add/page.tsx` | Full-page add route; mounts `LearningDialog` open, calls `learningRepo.add`, closes via `router.back()` on `onOpenChange` |
| `/learning/@modal/(.)add` | `app/(app)/learning/@modal/(.)add/page.tsx` | Intercepted modal version of add route |
| `/learning/edit/[id]` | `app/(app)/learning/edit/[id]/page.tsx` | Full-page edit route; loads item via `learningRepo.getById(id)`, calls `learningRepo.update`, closes via `router.back()` |
| `/learning/@modal/(.)edit/[id]` | `app/(app)/learning/@modal/(.)edit/[id]/page.tsx` | Intercepted modal version of edit route |

## Validation Schema (`src/lib/validation/schemas/learning.schema.ts`)
`learningItemSchema` is a Zod `discriminatedUnion("type", [...])` covering all 12 types. Each sub-schema enforces its own `status` enum and type-specific optional fields. `LearningItemInput = z.infer<typeof learningItemSchema>`.

Key constraints: `title` min 2 / max 120 chars; `notes` max 2000; `url`/`resourceUrl` must be valid URL or empty string; `rating` 1–5; `difficulty` for problem-solving is `"easy" | "medium" | "hard"`.

## Learning Plans (planner)

A plan is a phased roadmap for one topic (e.g. "React"), approved by the user and then tracked. Drafts are never stored; they live in the wizard until approved.

- Types: `src/features/learning/types/plan.ts` (`LearningPlan`, `PlanPhase`, `PlanStep`, `NewLearningPlan`, `LearningPlanDraft`). Phases and steps are nested inside the plan record.
- Dexie table `learningPlans` (schema `dbSchemaV13`, Dexie version 13): `"id, userEmail, status, planKey, deleted, updatedAt"`. Synced through Drive (`SYNCABLE_TABLES`, business key `planKey`). Feeds `keys.learning.all` in `dexie-bridge.tsx`.
- Repo `src/repositories/learningPlanRepo.ts`: `create` (rejects a duplicate `planKey`), `getAll(email)`, `getById`, `update`, `replacePhases` (bumps `version`), `setStepDone` (completes or reopens the plan automatically), `linkStep`, `setStatus`, `softDelete`.
- Hooks: `hooks/plan-queries.ts` (`useLearningPlans`, `useLearningPlan`), `hooks/plan-mutations.ts`. Keys: `keys.learning.plans(email)`, `keys.learning.planDetail(id)`.
- Validation: `src/lib/validation/schemas/learningPlan.schema.ts` (`PLAN_LIMITS`, `planRequestSchema`, `learningPlanSchema`).
- Rule: dates, hours and weekly load are computed by code from hours/week and weeks. The model proposes titles, order and kind only.
