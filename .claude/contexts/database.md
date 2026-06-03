# Database Implementation (Hybrid Local-First & Cloud)

## Overview
The application employs a hybrid storage strategy to balance privacy, offline availability, and cloud synchronization. It combines **Dexie.js (IndexedDB)** for the bulk of application data and **Firebase (Firestore & Auth)** for identity and critical global state.

## 1. Local Storage: Dexie.js (IndexedDB)
Dexie provides persistent, client-side storage for the core application features. This ensures the app remains functional offline and provides instant data access.

- **Instance**: Initialized in `src/db/dexie.ts`.
- **Database Name**: `PulseFinanceDB`
- **Typing**: The `db` instance is cast to `PulseDatabase` as `typedDb` for full TypeScript type safety.
- **Repository Pattern**: All local data access is decoupled through repositories (e.g., `transactionsRepo.ts`, `eventsRepo.ts`).
- **Reactivity**: Uses `useLiveQuery` from `dexie-react-hooks` to automatically update the UI when the database changes.

### Core Entities
Entities are defined in `src/db/types.ts` and `src/db/entities.ts`. Most extend `SyncableEntity` to facilitate Drive synchronization.
- **Feature Data**: Transactions, Budgets, SavingsGoals, Reviews, HealthEntries, etc.
- **Local Config**: User settings and app preferences.

## 2. Cloud Storage: Firebase Firestore
Firebase is used for data that must be globally consistent across devices and accessible regardless of local state.

- **User Profiles**: Stores `displayName`, `avatar`, and basic account info in the `users` collection.
- **Subscriptions**: Manages premium status and plan details in the `subscriptions` collection.
- **Backup Metadata**: Stores metadata about Google Drive backups in the `backups` collection to coordinate restores.
- **Access Pattern**: Managed via `firestoreUtils` and specialized repositories like `firebaseUserRepo.ts`.

## 3. Identity Management: Firebase Auth
Authentication is handled entirely by Firebase Auth, providing secure sign-in (Google) and session management.
- **Integration**: The `AuthProvider` orchestrates the bridge between Firebase Auth and the local app state.
- **Session Link**: The Firebase `uid` is used as the primary key to link cloud profiles and backup metadata to the local user.

## Data Synchronization Strategy
While Firebase handles identity and profiles, the bulk of user data is synchronized via **Google Drive** (not Firebase), using the Drive `appDataFolder`. This ensures the user maintains ownership of their detailed personal logs while leveraging Firebase for the account infrastructure.

## Key Design Decisions
- **Local-First**: Feature data is always written to Dexie first to ensure zero-latency UI updates.
- **UUIDs**: All entities use UUID strings to prevent collisions during cloud synchronization.
- **Atomic Updates**: Critical multi-table updates are wrapped in `typedDb.transaction()` to ensure consistency.
- **Validation**: Data being imported from cloud backups is strictly validated using Zod schemas before being committed to the local database.
