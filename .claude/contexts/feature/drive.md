# Drive Sync Feature

## Overview
The Drive Sync feature provides a robust system for backing up application data to Google Drive and restoring it across multiple devices. It ensures that users' personal data (finance, health, goals, etc.) is persisted safely and can be recovered or synchronized seamlessly.

## Core Components

### 1. SyncProvider
The `SyncProvider` is a client-side wrapper that orchestrates the synchronization lifecycle. It monitors the user's connection status and checks for remote backup metadata on startup to notify the user if a newer version exists on the server.

### 2. Drive Service & Repository
- **`drive.service.ts`**: Handles the high-level logic for connecting to Drive, managing tokens, and triggering sync operations.
- **`syncRepo.ts`**: Manages the local synchronization state, including `lastSyncAt` timestamps and sync status.

### 3. Background Workers
To prevent the UI from freezing during large data transfers or complex merges, the feature uses dedicated Web Workers:
- **`backup.worker.ts`**: Serializes all local database entities into a JSON payload and uploads it to the Drive `appDataFolder`.
- **`import.worker.ts`**: Downloads the backup payload, validates it against Zod schemas, and performs bulk inserts into IndexedDB.
- **`sync.worker.ts`**: Handles the complex logic of merging remote data with local data, applying deduplication based on business keys.

### 4. Server-Side API (`app/api/drive/`)
Since Google Drive API requires secure handling of client secrets and OAuth tokens, a set of API routes act as a proxy:
- **Auth Flow**: `/auth-url`, `/exchange-code`, `/refresh-token`, `/revoke-token` handle the OAuth2 lifecycle.
- **Data Transfer**: `/backup-metadata`, `/upload-backup`, `/download-backup` manage the actual data movement between the client and Drive.
- **Premium gate**: All 8 routes call `hasPremiumFeatureServer(uid, PREMIUM_FEATURES.DRIVE_SYNC)` and return HTTP 402 if the user lacks an active subscription. This is enforced at the API layer — bypassing the UI gate does not grant access.

## User Flow & Operations

### Connection
Users can connect their Google account via the **Drive Connection Card** in the Settings. This triggers the OAuth2 flow and stores the access/refresh tokens securely.

### Backup
- **Manual Backup**: Users can trigger a backup from the Settings.
- **Automatic Backup**: The system can be configured to back up data periodically.

### Restore & Sync
- **Initialization**: On first load or after connecting, the app checks for existing backups.
- **Conflict Resolution**: If a conflict is detected during sync, a **Conflict Dialog** is presented to the user to decide which version of the data to keep.

## Technical Implementation
- **Storage**: Utilizes the Google Drive `appDataFolder` for hidden, app-specific storage.
- **Backup filename**: `pulse-backup.json` — single file in `appDataFolder`.
- **OAuth scope**: `https://www.googleapis.com/auth/drive.appdata` only. The user's regular Drive files are never visible to the app.
- **Conflict resolution**: Last-write-wins (LWW) by `updatedAt` for business-key duplicates (`sync.worker.ts`). True ID collisions where both sides changed since the last sync surface a `SyncConflict` in the conflict dialog for the user to resolve manually.
- **Validation**: Every import is validated using Zod schemas to prevent database corruption from malformed backups.
- **Atomic Operations**: Restores are performed within a Dexie transaction to ensure the database remains consistent even if the import is interrupted.
