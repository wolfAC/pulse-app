# Drive Sync Feature

## Overview
The Drive Sync feature provides a robust system for backing up application data to Google Drive and restoring it across multiple devices. It ensures that users' personal data (finance, health, goals, etc.) is persisted safely and can be recovered or synchronized seamlessly.

## Core Components

### 1. SyncProvider
The `SyncProvider` is a client-side wrapper that orchestrates the synchronization lifecycle. It syncs by itself: once right after sign-in (this is what brings a new device its data, there is no Restore button), then every 15 minutes while open and when the app returns to the foreground, it asks Drive for the backup's modified-time and runs a sync only when it is newer than this device's last sync. "Auto sync" off in the Drive card turns all of this off.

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

### Sync (automatic)
- **`services/drive-sync.service.ts`** is the one sync path: download Drive's backup (none yet counts as empty), merge with local (`sync.worker.ts`), write the merge locally if Drive had something new, upload it if this device had something new. It never uploads less than Drive already holds, so a new or empty device is safe.
- **Per-device clock**: `driveLastSyncAt` in device prefs. Firestore's `lastSyncAt` is shared by every device (the other device sets it), so it cannot answer "is there something newer for me?"; it is still written but not read.
- **Automatic backup** (`lib/auto-backup.ts`) runs the same sync after local edits (debounced). The hooks ignore writes that come from applying a merge (`isApplyingSync`).
- **Conflicts**: background syncs settle a same-record conflict by newest `updatedAt` (`resolveConflictsNewest`). The manual **Sync** button still opens the Conflict Dialog.
- **Safety net**: `performBackup` (blind full upload) refuses to run unless `driveBaselineUid` matches the signed-in user, which a sync sets.
- **Known gap**: hard deletes (e.g. notifications) are not tombstoned, so a merge can bring them back from another device.

## Technical Implementation
- **Storage**: Utilizes the Google Drive `appDataFolder` for hidden, app-specific storage.
- **Backup filename**: `pulse-backup.json` — single file in `appDataFolder`.
- **OAuth scope**: `https://www.googleapis.com/auth/drive.appdata` only. The user's regular Drive files are never visible to the app.
- **Conflict resolution**: Last-write-wins (LWW) by `updatedAt` for business-key duplicates (`sync.worker.ts`). True ID collisions where both sides changed since the last sync surface a `SyncConflict` in the conflict dialog for the user to resolve manually.
- **Validation**: Every import is validated using Zod schemas to prevent database corruption from malformed backups.
- **Atomic Operations**: Merges are written within a Dexie transaction to ensure the database remains consistent even if the import is interrupted.

## Connecting on Android

- The app asks Google Play services (`driveToken` in `MainActivity.kt`, wrapped by `src/lib/desktop/drive-android.ts`), which
  shows its own sheet in the app. The browser is only used when that fails.
- No token is stored. The Firestore document has `clientId: "android"` and empty tokens, and `getElectronDriveToken` asks the
  phone for a fresh one each time. Other devices can't use such a connection: they ask to reconnect (`pickRefreshClient`).
- It needs the Android OAuth client (package name and SHA-1) in the same Google Cloud project as the web client.
