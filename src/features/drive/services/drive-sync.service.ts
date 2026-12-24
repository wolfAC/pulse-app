import { API_BASE } from "@/lib/api";
import { electronFetch } from "@/lib/electron-fetch";
import { prefsRepo } from "@/repositories/prefsRepo";
import { syncRepo } from "@/repositories/syncRepo";
import { BackupData, BackupFile, backupWorker } from "../workers/backup.worker";
import { SYNCABLE_TABLES } from "../workers/syncable-tables";
import { SyncResult, resolveConflictsNewest, syncWorker } from "../workers/sync.worker";
import { driveService } from "./drive.service";
import {
  driveBackupModifiedTime,
  driveDownloadDirect,
  driveUploadDirect,
  getElectronDriveToken,
} from "./drive-transport";

/**
 * Two-way Drive sync with no UI: download the backup, merge it with this device's data, write the merge
 * locally when Drive had something new, and upload it when this device had something new. A device never
 * replaces the file with less than Drive already holds, so a new or empty device is safe to sync.
 *
 * The "last synced" time is per device (device prefs), not the per-user value in Firestore: the other
 * device sets that one, which made "is there a newer backup?" and conflict detection compare against
 * the wrong moment.
 */

const EMPTY_BACKUP: BackupFile = {
  version: "1.0",
  exportedAt: 0,
  metadata: { deviceId: "", appVersion: "", lastSyncAt: 0 },
  data: {},
};

export interface SyncContext {
  local: BackupFile;
  remote: BackupFile;
}

export interface SyncOutcome {
  summary: SyncResult["summary"];
  /** Drive had changes that were written to this device. */
  pulled: boolean;
  /** This device had changes that were uploaded. */
  pushed: boolean;
}

// While a merge is being written locally, the auto-backup hooks must not treat it as the person's edit.
let applying = false;
export const isApplyingSync = () => applying;

async function withToken<T>(run: (token: string) => Promise<T>): Promise<T> {
  let token = await getElectronDriveToken();
  try {
    return await run(token);
  } catch (err) {
    if (err instanceof Error && /401|403|invalid.?token|auth/i.test(err.message)) {
      token = await getElectronDriveToken(true);
      return await run(token);
    }
    throw err;
  }
}

/** The backup on Drive. A Drive with no backup yet (first device ever) counts as an empty one. */
export async function downloadRemoteBackup(): Promise<BackupFile> {
  try {
    let content: string;
    if (window.desktop) {
      content = await withToken((token) => driveDownloadDirect(token));
    } else {
      const authToken = await driveService.getAuthToken();
      const response = await electronFetch(`${API_BASE}/api/drive/download-backup`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Download failed (${response.status})`);
      }
      ({ content } = await response.json());
    }
    return JSON.parse(content) as BackupFile;
  } catch (err) {
    if (err instanceof Error && /no backup/i.test(err.message)) return EMPTY_BACKUP;
    throw err;
  }
}

export async function uploadBackup(backup: BackupFile): Promise<void> {
  const content = JSON.stringify(backup);
  if (window.desktop) {
    await withToken((token) => driveUploadDirect(token, content));
    return;
  }
  const authToken = await driveService.getAuthToken();
  const response = await electronFetch(`${API_BASE}/api/drive/upload-backup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
    body: JSON.stringify({ content }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? `Upload failed (${response.status})`);
  }
}

/** When the backup on Drive was last written (ms), or null when there is none or it cannot be read. */
export async function remoteModifiedAt(): Promise<number | null> {
  if (window.desktop) {
    const found = await withToken((token) => driveBackupModifiedTime(token));
    return found ? new Date(found).getTime() : null;
  }
  const authToken = await driveService.getAuthToken();
  const response = await electronFetch(`${API_BASE}/api/drive/backup-metadata`, {
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!response.ok) return null;
  const meta = (await response.json()) as { exists?: boolean; modifiedTime?: string };
  return meta.exists && meta.modifiedTime ? new Date(meta.modifiedTime).getTime() : null;
}

export async function getDeviceLastSync(): Promise<number> {
  return (await prefsRepo.getPrefs()).driveLastSyncAt;
}

/** Downloads Drive's backup and merges it with this device's data. Writes nothing. */
export async function prepareSync(): Promise<{ result: SyncResult; context: SyncContext }> {
  const deviceId = await syncRepo.getDeviceId();
  const lastSyncAt = await getDeviceLastSync();
  const remote = await downloadRemoteBackup();
  const local = await backupWorker.createBackup(deviceId, lastSyncAt);
  const result = await syncWorker.mergeSync(local.data, remote.data, lastSyncAt);
  return { result, context: { local, remote } };
}

/** How many rows in `a` are missing from `b` or differ from it (by id and `updatedAt`). */
export function countDifferences(a: BackupData, b: BackupData): number {
  let count = 0;
  for (const { key } of SYNCABLE_TABLES) {
    const other = new Map((b[key] ?? []).map((row) => [row.id, row.updatedAt]));
    for (const row of a[key] ?? []) {
      if (other.get(row.id) !== row.updatedAt) count++;
    }
  }
  return count;
}

/** Writes a merge: locally when Drive had something new, to Drive when this device had something new. */
export async function commitSync(uid: string, result: SyncResult, { local, remote }: SyncContext): Promise<SyncOutcome> {
  const pulled = countDifferences(result.mergedData, local.data) > 0;
  const pushed = countDifferences(result.mergedData, remote.data) > 0;

  if (pulled) {
    applying = true;
    try {
      await syncRepo.applyMergedData(result.mergedData);
      // The hooks fire when the write transaction completes, just after this resolves.
      await new Promise((resolve) => setTimeout(resolve, 100));
    } finally {
      applying = false;
    }
  }

  if (pushed) {
    await uploadBackup({
      version: "1.0",
      exportedAt: Date.now(),
      metadata: { deviceId: local.metadata.deviceId, appVersion: local.metadata.appVersion, lastSyncAt: Date.now() },
      data: result.mergedData,
    });
  }

  const now = Date.now();
  await prefsRepo.updatePrefs({ driveLastSyncAt: now, driveBaselineUid: uid });
  await syncRepo.updateSyncState(uid, { lastSyncAt: now });
  return { summary: result.summary, pulled, pushed };
}

let inFlight: Promise<SyncOutcome> | null = null;

/** The no-prompt sync used at login, periodically and by automatic backup. Conflicts: newest edit wins. */
export function runDriveSync(uid: string): Promise<SyncOutcome> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const { result, context } = await prepareSync();
    resolveConflictsNewest(result);
    return await commitSync(uid, result, context);
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
