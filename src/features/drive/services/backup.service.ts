import { API_BASE } from "@/lib/api";
import { electronFetch } from "@/lib/electron-fetch";
import { prefsRepo } from "@/repositories/prefsRepo";
import { syncRepo } from "@/repositories/syncRepo";
import { backupWorker } from "../workers/backup.worker";
import { driveService } from "./drive.service";
import { driveUploadDirect, getElectronDriveToken } from "./drive-transport";

/**
 * Serializes the current syncable tables and uploads them to Drive as
 * `pulse-backup.json`, overwriting the previous file in place. Because this
 * is a full re-dump rather than an incremental diff, running it after any
 * create/update/delete keeps the remote backup in sync with local state —
 * deletions are reflected on the very next call, with no separate "remove"
 * path needed.
 *
 * Plain async function (no React state) so it can run both from the manual
 * "Backup"-triggered hook and from the Dexie-hook-driven auto-backup path.
 */
export class NotBaselinedError extends Error {
  constructor() {
    super("This device hasn't synced with Google Drive yet. Tap Sync (or Restore) once first, so it can't overwrite your backup.");
    this.name = "NotBaselinedError";
  }
}

/** Records that this device now holds what Drive holds, so automatic backup may upload from it. */
export async function markDriveBaseline(uid: string): Promise<void> {
  await prefsRepo.updatePrefs({ driveBaselineUid: uid });
}

export async function isDriveBaselined(uid: string): Promise<boolean> {
  return (await prefsRepo.getPrefs()).driveBaselineUid === uid;
}

export async function performBackup(uid: string): Promise<void> {
  // A full upload replaces the file on Drive. A device that has never pulled from Drive (new, reinstalled,
  // or signed in fresh) would replace a full backup with its empty state.
  if (!(await isDriveBaselined(uid))) throw new NotBaselinedError();
  const deviceId = await syncRepo.getDeviceId();
  const state = await syncRepo.getSyncState(uid);
  const lastSyncAt = state?.lastSyncAt || 0;
  const backup = await backupWorker.createBackup(deviceId, lastSyncAt);
  const content = JSON.stringify(backup);

  if (window.desktop) {
    let token = await getElectronDriveToken();
    try {
      await driveUploadDirect(token, content);
    } catch (err) {
      if (err instanceof Error && /401|403|invalid.?token|auth/i.test(err.message)) {
        token = await getElectronDriveToken(true);
        await driveUploadDirect(token, content);
      } else throw err;
    }
  } else {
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

  await syncRepo.updateSyncState(uid, { lastSyncAt: Date.now() });
}
