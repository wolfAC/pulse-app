# Finance Feature

## Overview
The Finance feature provides a comprehensive system for managing personal finances. It allows users to track spending through transactions, set and monitor category-based budgets, and save toward specific financial targets.

## Core Components
- **Finance Tracker**: The main management interface, divided into five primary tabs:
    - **Budgets (Overview)**: Visualizes budget vs. actual spending across different categories.
    - **Transactions**: A detailed ledger of all income and expense entries.
    - **Savings**: Tracks progress toward specific savings goals.
    - **Recurring**: Recurring payments (EMIs, rent, subscriptions) and loans. See "EMIs, recurring payments and loans" below.
    - **Analytics**: Provides high-level insights and trends based on financial data, including a "Fixed commitments" card.
- **Budgets Overview**: Displays a set of budget cards that track spending limits for categories like Food, Transport, and Shopping.
- **Transactions Section**: Manages the transaction ledger, supporting both manual entry and bulk import.
- **Savings Section**: Manages long-term savings goals, tracking the current amount saved against a target.
- **Statement Import Dialog**: Allows users to import multiple transactions at once, streamlining the data entry process.

## Financial Data Models
The feature manages three interconnected data types:

### 1. Transactions
Individual records of money moving in or out.
- **Types**: Income or Expense.
- **Attributes**: Amount, Category (e.g., Salary, Food & Dining), Note, Counterparty, and Tags.
- **Sources**: Can be entered manually or via bank statement import.
- **Type**: `Transaction` fully extends `SyncableEntity` (has `id`, `createdAt`, `updatedAt`, `deleted`, `deletedAt?`, `sourceDevice`, `syncVersion`).
- **Duplicate prevention**: Every transaction record carries a `duplicateKey?: string` field, generated from `(amount, transactionDate, counterParty, note)` via `generateTransactionDuplicateKey()` in `src/lib/validation/duplicate-checks/transaction.validator.ts`. Both `transactionsRepo.create` and `transactionsRepo.createMany` compute and persist this key automatically.

### 2. Budgets
Monthly limits set for specific expense categories.
- **Attributes**: Category, Limit (numeric), and Month (YYYY-MM).
- **Purpose**: Used to track spending limits and prevent overspending in specific areas.

### 3. Savings Goals
Targeted funds for future purchases or emergencies.
- **Attributes**: Title, Target Amount, Current Amount, and optional Deadline.
- **Purpose**: Visualizes progress toward a financial milestone.

### 4. Wallets
Account/wallet configuration used to associate transactions with a source.
- **Type**: `Wallet` is a plain config type — it does NOT extend `SyncableEntity`.
- **Shape**: `{ id, userEmail, name, currency, balance, createdAt: number, updatedAt: number, deleted?: boolean, deletedAt?: number }`.
- **Soft-delete**: `walletsRepo.delete()` sets `deleted: true` and `deletedAt: Date.now()`. `walletsRepo.getAll()` filters `!w.deleted` so soft-deleted wallets are invisible to the UI.

## User Flow & CRUD Operations
- **Managing Budgets**:
    - **Add/Edit**: Users can create or modify budget limits for specific categories via modals or direct page routes (`/finance/budget/add`, `/finance/budget/edit/[id]`).
    - **Delete**: Budgets can be removed through the budget management interface.
- **Tracking Transactions**:
    - **Add**: Users can log a single transaction manually via `/finance/transaction/add`.
    - **Bulk Import**: Users can upload multiple transactions using the `StatementImportDialog`.
    - **Edit/Delete**: Individual transactions can be updated or removed via `/finance/transaction/edit/[id]`.
- **Savings Management**:
    - **Create Goal**: Users set a target amount and title for a new savings goal via `/finance/savings/add`.
    - **Update Progress**: Users can update the current amount saved via `/finance/savings/edit/[id]`.
    - **Delete**: Savings goals can be removed once achieved or abandoned.

## Performance & Architecture
To ensure smooth user experience with larger datasets and complex forms, the following optimizations have been implemented:
- **Form Management**: Transitioned from top-level controlled state to `react-hook-form` in primary modals (e.g., Transaction Dialog) to prevent full-component rerenders on every keystroke.
- **Memoization**: Key-input components like `CurrencyInput` are memoized to isolate rendering updates.
- **Data Integrity**: All ID handling has been migrated to UUID strings to support the scalable indexing system.

## Technical Implementation
- **State Management**: Managed via Dexie.js (IndexedDB) through repositories (`transactionsRepo`, `budgetsRepo`, `goalsRepo`, `walletsRepo`). This provides persistent storage and efficient indexing.
- **Data Model**: Defined in `src/db/entities.ts` and `src/lib/types/finance.ts`, including a robust set of predefined categories and icons for consistency.
- **Currency Support**: Supports multiple global currencies (USD, EUR, GBP, JPY, CAD, AUD, INR), allowing users to personalize their financial dashboard.
- **View Flexibility**: Supports Grid and List layouts via the `ViewToggle` component in the main tracker.

## Analytics Worker (`src/lib/analytics/analytics.worker.ts`)
Finance analytics are computed off the main thread inside `computeFinance()`:
- **Month bucketing uses `transactionDate`** (not `createdAt`). The worker slices `tx.transactionDate.slice(0, 7)` to get `YYYY-MM`. It only falls back to `new Date(tx.createdAt).toISOString().slice(0, 7)` when `transactionDate` is absent — this was a historical bug that has been fixed; `transactionDate` is now always present on imported and manual transactions.
- The worker receives pre-fetched arrays via `COMPUTE_ALL` message: `{ transactions, budgets, categories, ... }`.
- Finance output includes: current month income/expense/savingsRate, top spending category, budget utilization, overspent categories, recurring subscription detection, hidden fee detection, and MoM trend deltas.

## Bank Statement Parser (`src/workers/statement-parser.worker.ts`)
The statement import pipeline is fully off-thread:
- **Worker**: `src/workers/statement-parser.worker.ts` — orchestrates PDF text extraction (via `pdfjs-dist`) and bank-specific parsing.
- **Bank parsers**: Loaded dynamically from `/public/parsers/{id}.parser.js` (currently `gpay`, `canara`). Each parser exports `detect(lines): boolean` and `parse(lines): ParsedRow[]`. Adding a new bank requires only a new parser file — no worker changes.
- **`ParsedRow`**: `{ date, time, details, counterParty, type, amount, refId, bank, category? }`.
- **Post-processing**: The worker normalizes counterparty names (strips UPI/POS/NEFT prefixes, fuzzy-matches against a merchant lookup) and predicts categories via a keyword matrix before emitting `{ type: "done", rows }`.
- **Hook**: `useStatementParser()` in `src/features/finance/hooks/use-statement-parser.ts` manages the worker lifecycle and streams `progress`, `detected`, `done`, and `error` messages back to the UI.
- **Persistence**: The `StatementImportDialog` / screen handler maps `ParsedRow[]` to `Transaction` shape and calls `transactionsRepo.createMany()`, which bulk-inserts with auto-generated `id`, `duplicateKey`, `createdAt`, `updatedAt`, `syncStatus: "pending"`.

## EMIs, recurring payments and loans
Added in three steps: a category, recurring payments, and a loan tracker. Nothing here posts by itself: a due payment is a reminder, and the user taps **Post** (amount and date can be changed for that one payment) or **Skip**.

- **Category**: `"EMI & Loans"` (`categories.expense`, expense only, not offered for work expenses). Matched by keyword in `lib/finance/category-mapper.ts` (statement import) and `EXPENSE_KEYWORDS` in `ai/utils/transaction-draft.ts` (chat and scanned bills); the rule is first in both so "EMI" beats "bill" or "store". The assistant calculator's `mentionsName` accepts a whole 3-letter word ("EMI") as naming the category.
- **Recurring payments** (`recurringTransactions`, Dexie v10, synced): a `RecurringTransaction` is a `SyncableEntity` with `title`, `category`, `amount`, `frequency`, `anchorDay`, `nextDueDate` (`YYYY-MM-DD`, local), optional `endDate`, `lastPostedFor`, `loanId`, and `recurringKey` (the sync business key).
  - Dates are in `features/finance/utils/recurrence.ts` (pure): `advanceDue` keeps the anchor day, so a payment due on the 31st falls on the 28th/29th in February and returns to the 31st.
  - `recurringRepo.post(id, expectedDue, {amount?, date?})` runs in **one Dexie transaction**: it creates the transaction (`recurringId`, `loanId`, the due date in the note so the same payment posted on two devices has the same `duplicateKey`), then advances the due date. `expectedDue` is the date the screen showed; if the item has moved on, it throws `AlreadyHandledError` and writes nothing (double tap, second device). `skip` only advances.
  - Several missed months show as "N due in total" and are posted one at a time.
  - `notifyDuePayments` (`lib/notifications/due-payments.ts`) creates a `reminder` notification per due payment, called from `reminderWorkerManager.checkReminders` on app open. Web has no background scheduler, so reminders appear when the app is opened. Overlapping calls share one run (the repo's own "one a day" check can't see a write still in flight).
  - A recurring item for a loan whose instalments are all recorded is shown as ended even if the last EMI was typed by hand (`recurringRepo.list`).
- **Loans** (`loans`, Dexie v10, synced): the user enters amount, interest rate, tenure (months or years), rate type (`reducing` or `flat`) and first EMI date; `features/finance/utils/loan.ts` (pure) works out the EMI, total interest, total payable and the instalment schedule. The EMI field can be overridden with the lender's figure and the totals follow it. Saving creates the loan **and** its monthly recurring item together.
  - **Progress is derived**, never stored: paid count and amount come from live transactions that carry the `loanId` (`loansRepo.paidByLoan`), so editing or deleting a recorded EMI updates it. `loanProgress` gives percent done, paid so far, remaining, interest paid, estimated principal outstanding, next EMI date and payoff date. Balances are estimates from the schedule; extra money paid beyond the schedule is reported as `extraPaid`.
  - An EMI typed by hand can be linked to a loan with the optional "Loan" select on the transaction form (shown for the EMI & Loans category).
  - When the last EMI is recorded through Post, the loan closes and its reminder stops.
- **Fixed commitments**: `isFixedCommitment` (`utils/commitments.ts`) = an expense in EMI & Loans, or with a `loanId`/`recurringId`. The Analytics tab shows the month's total, share of spending and income left; the analytics worker adds `currentMonth.fixedCommitments`, `monthly[].fixed` and `loans[]` (`LoanSummary`) to the cached finance analytics, and `ai-context.ts` turns them into facts for the assistant ("Loan Car loan: 7 of 60 EMIs paid ..."). EMIs and loan instalments are no longer reported as "subscriptions".
- **Cache**: posting an EMI or adding/deleting a loan deletes the cached `fin_<email>` analytics entry so the assistant recomputes instead of quoting old figures (the cache is otherwise refreshed every 15 minutes). Adding an ordinary transaction does not (existing behaviour).
- **Database**: `db/schema.ts` keeps `dbSchemaV9` (frozen) for versions 4 to 9 and `dbSchema` for version 10, so the upgrade is a real diff (new `loans` table; `transactions.loanId` and new `recurringTransactions` indexes). Backups (`lib/export`, `lib/import`) include both tables; a backup made before they existed leaves the device's rows alone.
- **Tests**: `emi-category`, `recurrence-math`, `loan-math`, `recurring`, `loans`, `emi-commitments`, `loans-backup` (includes the schema upgrades).
- **Not verified**: Drive sync of the new tables between two real devices, the installed Tauri and Android builds, and a real older-version device (the upgrades are tested on copies of the schema in a scratch database).

## Debts, owed money, forecast and SBI import (the second round)
The tab is now called **Commitments** (its value and `data-cy`s are still `recurring`).

- **Lender names**: `mapCategory` (statement path) matches Slice, KreditBee, SMFG, PayU Finance, Moneyview and others by name. In chat, ordinary-word names ("slice", "navi") only count next to emi/loan/instalment/repay.
- **Quick loans** (`loans.mode = "quick"`): entered as EMI + instalments left (+ already paid, + next date), with no interest invented. `quickLoanFields` (`utils/loan.ts`) shifts `firstEmiDate` back by the paid count and stores `emiDay` so a 31st survives February. `priorPaidCount/Amount` are added to what the saved transactions say (`loanProgress`). An irregular schedule (`customSchedule`, parsed from pasted lines by `parseSchedule`) lists only the instalments still to come; `recurringRepo.advance` makes the reminder follow each entry's own date and amount. `loansRepo.linkCandidates/linkTransactions` (`utils/loan-link.ts`) find saved payments by lender/name and count them, **lowering `priorPaid*` by what is linked** so nothing is counted twice.
- **Forecast** (`utils/forecast.ts`, pure): `buildOutlook` expands recurring items (stopping at `endDate` or a loan's instalments left; overdue ones land on today), adds recurring income or an estimate (`inferIncome`: two similar months within 25%), takes off everyday spending (`everydayPerDay`: last 90 days, not EMIs/recurring/debt payments, none under 14 days of history) and walks the days to find the first balance below zero. The starting balance is the device pref `cashBalance {amount, asOf}`; payments recorded after `asOf` are applied first (`adjustBalance`). Every result lists its `assumptions`. UI: `DebtOverviewCard` and `ForecastCard` (`forecast-card.tsx`) at the top of Commitments. `notifyDuePayments` also warns once per date when a payment due within 7 days can't be covered. The analytics worker adds `outlook` (next month, first shortfall, debt-free date, open-ended debts) for the assistant.
- **Money owed** (`debts`, Dexie v11, synced by `debtKey`): `Debt` = person, direction (`owed_to_me` / `i_owe`), amount, optional `expenseId` (a friend's share of a split) and `originTxId` (the payment that handed over/brought in the money). What is settled is **derived** from transactions carrying `debtId` (income for money owed to you, expenses for money you owe): `settledAmounts`, `debtState`, `summarizeDebts` (`utils/debts.ts`). `debtsRepo.splitExpense` creates one debt per person in one transaction and refuses shares above the expense. A payment towards money you owe counts as a fixed commitment.
- **Net views**: `netViews` leaves out others' shares of expenses you paid, money lent out and borrowed in, and friends' repayments, as **extra** figures; bank totals are unchanged. Shown in Analytics ("After shared expenses") and given to the assistant (`currentMonth.netView`, `owed`).
- **Statement import**: the SBI parser (`public/parsers/sbi.parser.js`) reads debit/credit from the cell the amount is in (`-` = empty), checks against the running balance, joins UPI narrations cut mid-word, drops the branch tail and sets aside transfers to yourself (holder name prefix or the note "self"). It exports `summarize` (the statement's own counts and totals) and the worker compares them with what was read (`StatementCheck`): the preview shows a green "matches" or a red warning. Locked PDFs: the worker reports a `PasswordException` and the dialog asks for the password (kept only while typed, cleared when used, never stored). The newest row's balance is offered as the bank balance. Person-to-person payments are grouped under **Needs a label** (`utils/transfer-labels.ts`): a category, a loan, or a debt, applied the right way round; chosen categories can be saved as `category_rule` memories and are applied to later imports.
- **pdf.js**: the worker uses `pdfjs-dist/legacy/build` (it carries the polyfills the newer build lacks, e.g. `Uint8Array.toHex`), so statements open in older browsers and WebViews as well.
- **Tests**: `debts-math`, `debts`, `forecast-math`, `forecast`, `transfer-labels`, `sbi-parser`, `statement-import` (real worker on synthetic PDFs from `cypress/fixtures/statements/make_fixture.py`, including a password-protected one), `loans-backup` (v9 to v11 and v10 to v11 upgrades). The SBI parser was also run on a real full-year statement locally: it reproduced the statement's own totals exactly. No real statement data is in the repo.
- **Not verified**: other banks' layouts, Drive sync of `debts`/`recurringTransactions`/`loans` between devices, and the installed Tauri/Android builds.

## Savings & Investments (expense category)
- One consolidated expense category, `INVESTMENT_CATEGORY = "Savings & Investments"` (`src/features/finance/utils/investments.ts`), for SIPs, mutual funds,
  stocks, FD/RD, gold, NPS/PPF. Available in budgets, transactions, recurring payments and statement import (auto-detected by `category-mapper.ts`).
  The income category "Investments" is different (returns and dividends).
- It is **saved, not spent**: the analytics worker counts it towards the savings rate and leaves it out of "top spending category" and "over budget"
  (a savings budget is a target). `currentMonth.invested` and `monthly[].invested` carry the amount; the dashboard score card shows it as "Invested".
- Transactions carry their category by name. The analytics worker must read `tx.category`, not the unused `categoryId`/categories table.
- Known gaps (not wired to the dashboard or analytics): events, medicines, savings goals (contributions do not create transactions), and
  loans / recurring dues / money owed have analytics but no dashboard widget.
