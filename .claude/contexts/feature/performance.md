# Performance Feature

## Overview
The Performance feature allows users to reflect on and track their work-related productivity and quality over time. It enables a a rhythmic review process (daily, weekly, or monthly) to help users identify patterns, celebrate wins, and pinpoint blockers.

## Core Components
- **Performance Tracker**: The main management interface. It allows users to filter reviews by period (Daily, Weekly, Monthly, or All) and toggle between Grid and List views.
- **Review Card**: Displays a summary of a performance review, including the overall score, a breakdown of specific metrics, and key highlights.
- **Review Editor (Add/Edit)**: A dedicated interface for creating and updating reviews. It allows users to:
    - Set the review period.
    - Score themselves across four key metrics: Productivity, Quality, Communication, and Learning.
    - List highlights, blockers, and areas for improvement.
    - Add general notes.
- **Delete Confirmation**: An `AlertDialog` used to confirm the permanent removal of a review.

## Key Metrics
The feature tracks four primary dimensions of performance, each scored from 0-100:
- **Productivity**: Efficiency and volume of work completed.
- **Quality**: Accuracy and standard of the work produced.
- **Communication**: Effectiveness of collaboration and information sharing.
- **Learning**: Growth in skills and acquisition of new knowledge.

The **Overall Score** is a derived value calculated from these four metrics.

## User Flow & CRUD Operations
- **Creating a Review**:
    1. User clicks "Add Review" in the `PerformanceTracker`.
    2. User is navigated to the review creation page (`/performance/review/add`).
    3. User enters scores, highlights, blockers, and notes.
    4. Data is persisted via `performanceRepo.createReview`.
- **Editing a Review**:
    1. User clicks a `ReviewCard` or the edit icon.
    2. User is navigated to the review edit page for that specific ID (`/performance/review/edit/[id]`).
    3. User modifies the review details.
    4. Data is updated via `performanceRepo.updateReview`.
- **Deleting a Review**:
    1. User clicks the trash icon on a `ReviewCard`.
    2. `AlertDialog` prompts for confirmation.
    3. `performanceRepo.deleteReview` is called to remove the review.

## Technical Implementation
- **State Management**: Managed via Dexie.js (IndexedDB) for persistent storage of performance reviews.
- **Data Model**: Defined in `lib/types/performance.ts`, using a `Review` interface that separates quantitative metrics from qualitative feedback (highlights, blockers, improvements).
- **Filtering & Sorting**: Reviews are filtered by `ReviewPeriod` and sorted by `createdAt` in descending order to ensure the most recent reflections are shown first.

## Work history import

- **Import** in the header opens `work-import-dialog.tsx`: git emails and schedule (saved as `prefs.workSchedule`), the agent prompt (full history or one day, `constants/work-prompt.ts`), and the file picker.
- File: NDJSON, a `zenso-work-history` header line (files made under the app's earlier names start with `pulse-work-history` or `zenbu-work-history` and still import) then one line per local date. Parsed in `workers/work-history.worker.ts`; format, hours, overtime and efficiency rules live in `utils/work-history.ts`.
- Stored in `workDays` (Dexie v14), one row per user per date, synced through Drive; re-importing a date replaces it. Only facts are stored; numbers are worked out on read.
- Reviews are soft deleted, and their duplicate key is user + context + period + local date.
