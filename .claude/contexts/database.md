# Database Implementation (Hybrid Local-First & Cloud)

## Overview
The application uses **Dexie.js (IndexedDB)** for all feature data and **Firebase (Firestore & Auth)** for identity and premium status.

## 1. Local Storage: Dexie.js (IndexedDB)

- **Instance**: `src/db/dexie.ts` — exported as `typedDb` (cast to `PulseDatabase`)
- **Database name**: `PulseFinanceDB`
- **Current schema version**: **11**
- **Repository pattern**: All DB access through `src/repositories/[feature]Repo.ts` — never query `typedDb` directly from components
- **Reactivity**: `useLiveQuery` from `dexie-react-hooks` for live UI updates

### Schema version history

| Version | Change |
|---------|--------|
| v4 | Learning Tracker module added |
| v5 | `userEmail` index on `analyticsCache` |
| v6 | Ensured `learningItems` table exists for all clients |
| v7 | `userEmail` index on `learningItems` + `wallets`; `[habitId+date]` unique compound; upgrade callback de-dupes `habitCheckIns` |
| v8 | `context` indexes; upgrade backfills `context` on existing records |
| v9 | `aiMemory` table (assistant memory, synced) |
| v10 | `loans` table; `recurringTransactions` becomes a synced `SyncableEntity` (`userEmail`, `recurringKey`, `loanId` indexes); `transactions.loanId` index. Versions 4 to 9 declare the frozen `dbSchemaV9`, version 10 the frozen `dbSchemaV10` (`src/db/schema.ts`), so Dexie sees a real diff at each step |
| v11 | `debts` table (money owed to and by people, synced) and a `debtId` index on `transactions`; `dbSchema` is now the version 11 schema |

### Tables (25 total)

**Feature data**: `users`, `events`, `transactions`, `wallets`, `budgets`, `savingsGoals`, `goals`, `categories`, `reviews`, `healthEntries`, `healthWorkouts`, `healthMedicines`, `healthMedicineLogs`, `notifications`, `habits`, `habitCheckIns`, `learningItems`, `reports`, `recurringTransactions`, `loans`, `debts`

**System / cache**: `syncQueue`, `imports`, `analyticsCache`, `aiInsightsCache`, `premiumCache`, `pricingCache`, `auditHistory`, `appCache`

### SyncableEntity standard

All entities that participate in Drive sync extend `SyncableEntity`:
```ts
interface SyncableEntity {
  id: string;
  createdAt: number;   // epoch ms
  updatedAt: number;   // epoch ms
  deleted: boolean;
  deletedAt?: number;
  sourceDevice: string;
  syncVersion: number;
  [key: string]: unknown;
}
```

**Compliant**: `Transaction`, `Budget`, `SavingsGoal`, `Goal`, `Event`, `Review`, `HealthEntry`, `HealthWorkout`, `HealthMedicine`, `HealthMedicineLog`, `Notification`, `Habit`, `HabitCheckIn`, `LearningItem`

**Purposeful exclusions**: `User`, `Wallet`, `Category` (config data, not synced). `Wallet` has `deleted?`/`deletedAt?` for soft-delete but does not extend `SyncableEntity`.

### Soft-delete pattern

**All 13 repositories enforce soft-delete**. Never use hard `delete()` for user data:
- Query: `.filter((e) => !e.deleted)`
- Delete: set `deleted: true`, `deletedAt: Date.now()`, `updatedAt: Date.now()`, increment `syncVersion`
- Create: initialise `deleted: false`, `sourceDevice: "local"`, `syncVersion: 1`

### Timestamps

All system timestamps (`createdAt`, `updatedAt`, `deletedAt`) are **epoch milliseconds** (`number`). Never use ISO strings for system timestamps.

### Duplicate prevention keys

| Entity | Key | Repo |
|--------|-----|------|
| Goals | `normalizedTitle` | `goalsRepo.ts` |
| Transactions | `duplicateKey` | `transactionsRepo.ts` |
| Reviews | `reviewKey` | `performanceRepo.ts` |
| HealthEntries | `healthKey` | `healthRepo.ts` |
| HealthWorkouts | `workoutKey` | `healthRepo.ts` |
| Events | `eventKey` | `eventsRepo.ts` |
| Notifications | `normalizedTitle` + 24h window | `notificationsRepo.ts` |
| LearningItems | `learningKey` (type+title+qualifier) | `learningRepo.ts` |
| HabitCheckIns | `[habitId+date]` compound unique | schema v7 |

## 2. Cloud Storage: Firebase Firestore

- **User Profiles**: `users` collection — `displayName`, `avatar`, basic account info
- **Subscriptions**: Premium status and `planExpiresAt` in `subscriptions` collection
- **Backup Metadata**: `backups` collection for Drive restore coordination
- **Access**: `firebaseUserRepo.ts`

## 3. Identity: Firebase Auth

- Standard Firebase SDK Google Sign-In
- `AuthProvider` bridges Firebase Auth to local app state
- Firebase `uid` is the primary key linking cloud profiles to local user

## Key Design Decisions

- **Local-first**: Feature data always written to Dexie first (zero-latency UI)
- **UUIDs**: All entity IDs are UUID strings to prevent sync collisions
- **Validation**: All cloud backup imports validated through Zod schemas before DB write
- **Worker boundary**: Workers must never access `typedDb` or repos directly — all DB reads/writes happen on the main thread
